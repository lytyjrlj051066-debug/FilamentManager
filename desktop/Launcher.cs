using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly:AssemblyTitle("3D打印耗材管家")]
[assembly:AssemblyProduct("3D打印耗材管家")]
[assembly:AssemblyDescription("只读同步本机耗材整理表")]

namespace FilamentManager {
 internal sealed class Workbook {
    internal const string FileName = "3D打印耗材整理表.xlsx";
    internal const int SizeLimit = 48 * 1024 * 1024;
    readonly string path;
    static long serial;
    readonly long instance=Interlocked.Increment(ref serial);
    public string FilePath {get{return path;}}
    public readonly string Mode;
    FileSystemWatcher watcher;
    long counter;
    public Workbook(string desktop, bool monitor = true, string selected = null, bool badConfig = false) {
        if (String.IsNullOrWhiteSpace(desktop) || !Path.IsPathRooted(desktop))
            throw new DirectoryNotFoundException("无法定位 Windows 桌面。");
        path = selected ?? Path.Combine(desktop, FileName);
        Mode = badConfig ? "fallback" : selected==null ? "desktop" : "custom";
        if (!monitor) return;
        // Watching and periodic file metadata checks work independently. No write access.
        try {
            watcher = new FileSystemWatcher(Path.GetDirectoryName(path), Path.GetFileName(path));
            watcher.IncludeSubdirectories = false;
            watcher.NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.Size | NotifyFilters.FileName | NotifyFilters.CreationTime;
            watcher.Changed += Changed;
            watcher.Created += Changed;
            watcher.Deleted += Changed;
            watcher.Renamed += delegate { Signal(); };
            watcher.Error += delegate { Signal(); };
            watcher.EnableRaisingEvents = true;
        } catch { Close(); }
    }
    public void Signal() { Interlocked.Increment(ref counter); }
    void Changed(object sender, FileSystemEventArgs e) { Signal(); }
    public void Close() { if(watcher!=null) { watcher.Dispose(); watcher=null; } }
    public string Stamp() {
        try {
            var info = new FileInfo(path);
            info.Refresh();
            if (!info.Exists) return "missing";
            if (info.Length > SizeLimit) return "large";
            if (info.Length == 0) return "empty";
            return instance.ToString("x") + "-" + info.LastWriteTimeUtc.Ticks.ToString("x") + "-" + info.Length.ToString("x") + "-" + Interlocked.Read(ref counter).ToString("x");
        } catch (UnauthorizedAccessException) { return "denied"; }
          catch (IOException) { return "busy"; }
    }
    public byte[] Read(out string revision) {
        revision=Stamp();
        if(revision.IndexOf('-') < 0) return null;
        try {
            byte[] buffer;
            // Do not change Workbook attributes, block Excel's Save As or request write privileges.
            using(var file = new FileStream(path, FileMode.Open, FileAccess.Read,
              FileShare.ReadWrite | FileShare.Delete, 65536, FileOptions.SequentialScan)) {
                long length=file.Length;
                if(length<=0 || length>SizeLimit) { revision = length<=0 ? "empty" : "large";return null; }
                buffer=new byte[(int)length];
                int done=0;
                while(done<buffer.Length) {
                    int n=file.Read(buffer,done,buffer.Length-done);
                    if(n<=0){revision="busy";return null;}
                    done+=n;
                }
                if(file.Length!=length){revision="busy";return null;}
            }
            if(revision!=Stamp()){revision="busy";return null;}
            return buffer;
        } catch (FileNotFoundException) {revision="missing";}
          catch (DirectoryNotFoundException) {revision="missing";}
          catch (UnauthorizedAccessException) {revision="denied";}
          catch (IOException) {revision="busy";}
        return null;
    }
 }

 internal sealed class LocalApp : IDisposable {
    static readonly Encoding UTF8 = new UTF8Encoding(false);
    volatile Workbook source;
    readonly string desktopFolder, settingsFile;
    readonly bool audit;
    readonly object sourceLock = new object();
    Workbook candidate;
    int picking;
    readonly string exampleFolder = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "examples");
    readonly byte[] page,compressedPage,spoolSurface;
    readonly TcpListener listener;
    readonly string host, origin, route;
    readonly Semaphore slots=new Semaphore(20,20);
    readonly Semaphore streams=new Semaphore(8,8);
    readonly Semaphore books=new Semaphore(2,2);
    readonly ManualResetEvent closing=new ManualResetEvent(false);
    readonly Stopwatch age=Stopwatch.StartNew();
    long lastVisit;
    int viewers;
    public string Url {get {return origin+route;}}
    public bool InUse {get {return Interlocked.CompareExchange(ref viewers,0,0)>0;}}
    static byte[] Resource(string name) {
        using(var file=Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        using(var output=new MemoryStream()) {
            if(file==null) throw new InvalidOperationException("应用资源缺失。");
            file.CopyTo(output);
            return output.ToArray();
        }
    }
    public LocalApp(string desktop, bool inspect = false) {
        page=Resource("Manager.Page");
        spoolSurface=Resource("Manager.SpoolSurface");
        using(var output=new MemoryStream()) {
            using(var encoder=new GZipStream(output,CompressionMode.Compress,true))
                encoder.Write(page,0,page.Length);
            compressedPage=output.ToArray();
        }
        desktopFolder=desktop;
        audit=inspect;
        settingsFile=Path.Combine(audit?desktop:AppDomain.CurrentDomain.BaseDirectory,"workbook.local.txt");
        source=LoadSelection();
        var token=new byte[24];
        using(var random=RandomNumberGenerator.Create()){random.GetBytes(token);}
        route="/"+BitConverter.ToString(token).Replace("-","").ToLowerInvariant()+"/";
        listener=new TcpListener(IPAddress.Loopback,0);
        listener.ExclusiveAddressUse=true;
        listener.Start(32);
        host="127.0.0.1:"+((IPEndPoint)listener.LocalEndpoint).Port.ToString(CultureInfo.InvariantCulture);
        origin="http://"+host;
        Visit();
        new Thread(Accept) {IsBackground=true,Name="本机耗材页"}.Start();
    }
    static string SourceHeaders(Workbook book){
        return "X-Workbook-Name: "+Convert.ToBase64String(UTF8.GetBytes(book.FilePath))+"\r\n"+
               "X-Workbook-Mode: "+book.Mode+"\r\n";
    }
    string CheckPath(string value){
        if(String.IsNullOrWhiteSpace(value)||value.Length>4096||value.Length<4||
           !Char.IsLetter(value[0])||value[1]!=':'||value[2]!='\\'||value.IndexOf(':',2)>=0||
           !String.Equals(Path.GetExtension(value),".xlsx",StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException();
        string path=Path.GetFullPath(value);
        if(Path.GetFileName(path).StartsWith("~$",StringComparison.Ordinal))throw new InvalidDataException();
        if(audit&&!String.Equals(Path.GetDirectoryName(path),desktopFolder.TrimEnd('\\'),StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException();
        var drive=new DriveInfo(Path.GetPathRoot(path));
        if(drive.DriveType==DriveType.Network||drive.DriveType==DriveType.CDRom)
            throw new InvalidDataException();
        return path;
    }
    Workbook LoadSelection(){
        try{
            var config=new FileInfo(settingsFile);
            if(!config.Exists)return new Workbook(desktopFolder);
            if(config.Length>16384||(config.Attributes&FileAttributes.ReparsePoint)!=0)throw new InvalidDataException();
            string path=CheckPath(File.ReadAllText(settingsFile,new UTF8Encoding(false,true)).TrimEnd('\r','\n'));
            return new Workbook(desktopFolder,true,path);
        }catch(Exception e){
            if(e is OutOfMemoryException||e is StackOverflowException)throw;
            return new Workbook(desktopFolder,true,null,true);
        }
    }
    void Remember(string path){
        if(path==null){
            if(File.Exists(settingsFile)||Directory.Exists(settingsFile))File.Delete(settingsFile);
            return;
        }
        string tmp=settingsFile+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
            using(var f=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                byte[] data=UTF8.GetBytes(path);
                f.Write(data,0,data.Length);
                f.Flush(true);
            }
            if(File.Exists(settingsFile))File.Replace(tmp,settingsFile,null);
            else File.Move(tmp,settingsFile);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
    }
    string ChooseFile(){
        if(audit){
            string test=Path.Combine(desktopFolder,"选中 样例.xlsx");
            return File.Exists(test)?test:null;
        }
        string selected=null;Exception failure=null;
        var thread=new Thread(delegate(){
            try{
                using(var picker=new OpenFileDialog()){
                    picker.Title="选择本机耗材工作簿（只读）";
                    picker.CheckFileExists=true;picker.CheckPathExists=true;
                    picker.Multiselect=false;picker.RestoreDirectory=true;
                    picker.InitialDirectory=Path.GetDirectoryName(source.FilePath);
                    picker.Filter="Excel 工作簿 (*.xlsx)|*.xlsx";
                    if(picker.ShowDialog()==DialogResult.OK)selected=picker.FileName;
                }
            }catch(Exception e){failure=e;}
        }){IsBackground=true};
        thread.SetApartmentState(ApartmentState.STA);
        thread.Start();thread.Join();
        if(failure!=null)throw new IOException("无法打开工作簿选择窗口。",failure);
        return selected;
    }
    void ChangeSelection(string request,Dictionary<string,string> headers,ReplyStream stream){
        if(request!="choose"&&request!="accept"&&request!="default"){Reject(stream);return;}
        if(Interlocked.CompareExchange(ref picking,1,0)!=0){
            Send(stream,"409 Conflict","text/plain",UTF8.GetBytes("selecting"));return;
        }
        Visit();
        try{
            if(request=="choose"){
                lock(sourceLock){candidate=null;}
                string path=ChooseFile();
                if(path==null){Send(stream,"204 No Content","text/plain",new byte[0]);return;}
                var next=new Workbook(desktopFolder,false,CheckPath(path));
                string revision;
                byte[] data=next.Read(out revision);
                if(data==null){Send(stream,"503 Service Unavailable","text/plain",UTF8.GetBytes(revision));return;}
                lock(sourceLock){candidate=next;}
                Send(stream,"200 OK","application/octet-stream",data,"X-Workbook-Revision: "+revision+"\r\n");
                return;
            }
            lock(sourceLock){
                string location=null;
                if(request=="accept"){
                    string expected;
                    if(candidate==null||!headers.TryGetValue("X-Workbook-Revision",out expected)||
                        expected.IndexOf('-')<0||expected!=candidate.Stamp()){
                        Send(stream,"409 Conflict","text/plain",UTF8.GetBytes("changed"));return;
                    }
                    location=candidate.FilePath;
                }
                if(closing.WaitOne(0)){Reject(stream);return;}
                // Change the active watcher only after the location was saved successfully.
                Remember(location);
                var previous=source;
                source=new Workbook(desktopFolder,true,location);
                previous.Close();candidate=null;
                Send(stream,"200 OK","text/plain",UTF8.GetBytes(source.Stamp()),SourceHeaders(source));
            }
        }catch(InvalidDataException){Send(stream,"400 Bad Request","text/plain",UTF8.GetBytes("unsupported"));}
         catch(UnauthorizedAccessException){Send(stream,"403 Forbidden","text/plain",UTF8.GetBytes("settings"));}
         catch(IOException){Send(stream,"409 Conflict","text/plain",UTF8.GetBytes("settings"));}
         finally{Interlocked.Exchange(ref picking,0);Visit();}
    }
    public void Visit(){Interlocked.Exchange(ref lastVisit,age.ElapsedMilliseconds);}
    public void Reload(){Visit();source.Signal();}
    public bool Done() {
        return closing.WaitOne(0)||(!InUse && Interlocked.CompareExchange(ref picking,0,0)==0 && age.ElapsedMilliseconds-Interlocked.Read(ref lastVisit)>=60000L);
    }
    public void Quit(){closing.Set();}
    public void Dispose(){
        closing.Set();
        listener.Stop();
        lock(sourceLock){source.Close();if(candidate!=null)candidate.Close();}
    }
    void Accept() {
        while(!closing.WaitOne(0)){
            try{
                var c=listener.AcceptTcpClient();
                if(!slots.WaitOne(0)){c.Close();continue;}
                ThreadPool.QueueUserWorkItem(Serve,c);
            }catch(ObjectDisposedException){return;}
             catch(SocketException){if(closing.WaitOne(200))return;}
        }
    }

    static string HeaderLine(NetworkStream s, ref int remaining){
        var b=new StringBuilder();
        while(--remaining>0 && b.Length<=8192){
            int v=s.ReadByte();
            if(v<0)throw new EndOfStreamException();
            if(v==10) return b.ToString().TrimEnd('\r');
            if(v!=13 && v!=9 && (v<32||v>126))throw new InvalidDataException();
            b.Append((char)v);
        }
        throw new InvalidDataException();
    }
    const string SharedHeaders=
        "Cache-Control: private, no-store, max-age=0\r\n"+
        "Pragma: no-cache\r\n"+
        "X-Content-Type-Options: nosniff\r\n"+
        "X-Frame-Options: DENY\r\n"+
        "Referrer-Policy: no-referrer\r\n"+
        "Cross-Origin-Resource-Policy: same-origin\r\n"+
        "Permissions-Policy: camera=(), microphone=(), geolocation=(), usb=()\r\n"+
        "Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'\r\n";
    // A single socket send can accept fewer bytes than requested. Track the
    // actual progress even for the larger page and XLSX responses. Leave the
    // socket lifetime to TcpClient so the final write can drain before close.
    sealed class ReplyStream : NetworkStream {
        internal ReplyStream(Socket socket) : base(socket, false) {}
        internal void SendAll(byte[] data) {
            int offset=0;
            while(offset<data.Length) {
                int sent=Socket.Send(data,offset,Math.Min(32768,data.Length-offset),SocketFlags.None);
                if(sent<=0)throw new IOException("The local client disconnected.");
                offset+=sent;
            }
        }
        internal void Finish() {
            Socket.Shutdown(SocketShutdown.Send);
            // Browsers close after consuming the Content-Length bytes. Bound
            // the wait so a stalled client cannot monopolize a worker.
            Socket.Poll(350000,SelectMode.SelectRead);
        }
    }
    static void Write(ReplyStream stream,string payload) {
        byte[] bytes=UTF8.GetBytes(payload);
        stream.SendAll(bytes);
    }
    static void Send(ReplyStream stream,string code,string type,byte[] bytes,string more="") {
        Write(stream,"HTTP/1.1 "+code+"\r\n"+SharedHeaders+"Content-Type: "+type+"\r\n"+more+
            "Content-Length: "+bytes.Length.ToString(CultureInfo.InvariantCulture)+"\r\nConnection: close\r\n\r\n");
        stream.SendAll(bytes);
        if(bytes.Length>=16384)stream.Finish();
    }
    static void Reject(ReplyStream stream){
        Send(stream,"404 Not Found","text/plain; charset=utf-8",UTF8.GetBytes("Not found"));
    }
    void Serve(object state) {
        var c=(TcpClient)state;
        try{
            c.NoDelay=true; c.ReceiveTimeout=2800;c.SendTimeout=5000;
            var endpoint=c.Client.RemoteEndPoint as IPEndPoint;
            if(endpoint==null||!IPAddress.IsLoopback(endpoint.Address))return;
            using(var s=new ReplyStream(c.Client)){
                int left=24576;long until=age.ElapsedMilliseconds+4000;
                var first=HeaderLine(s,ref left).Split(' ');
                if(first.Length!=3||(first[0]!="GET"&&first[0]!="POST")||(first[2]!="HTTP/1.1"&&first[2]!="HTTP/1.0")||
                    !first[1].StartsWith(route,StringComparison.Ordinal)){Reject(s);return;}
                string request=first[1].Substring(route.Length);
                var headers=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
                for(;;){
                    if(age.ElapsedMilliseconds>until) return;
                    string line=HeaderLine(s,ref left);
                    if(line.Length==0)break;
                    int pos=line.IndexOf(':');
                    if(pos<1 || headers.Count>=100){Reject(s);return;}
                    string name=line.Substring(0,pos).Trim(),value=line.Substring(pos+1).Trim();
                    if(headers.ContainsKey(name)){Reject(s);return;}
                    headers.Add(name,value);
                }
                string originValue,hostValue,site,contentLength,action;
                bool post=first[0]=="POST";
                if(!headers.TryGetValue("Host",out hostValue)||hostValue!=host||
                   (headers.TryGetValue("Origin",out originValue)&&originValue!=origin)||
                   (headers.TryGetValue("Sec-Fetch-Site",out site)&&site!="same-origin"&&site!="none")||
                   headers.ContainsKey("Transfer-Encoding")||
                   (headers.TryGetValue("Content-Length",out contentLength)&&(!post||contentLength!="0"))){
                   Reject(s);return;
                }
                if(post){
                    // No request can supply a path. Only this app's same-origin UI may
                    // open the native picker or remember a just-validated candidate.
                    if(!headers.TryGetValue("Origin",out originValue)||originValue!=origin||
                       !headers.TryGetValue("Sec-Fetch-Site",out site)||site!="same-origin"||
                       !headers.TryGetValue("X-Workbook-Action",out action)||action!=request){
                        Reject(s);return;
                    }
                    ChangeSelection(request,headers,s);return;
                }
                bool trustedRead=headers.TryGetValue("Sec-Fetch-Site",out site)&&site=="same-origin"&&
                    headers.TryGetValue("X-Workbook-Action",out action)&&action=="read";
                if(request=="book"&&!trustedRead){Reject(s);return;}
                switch(request){
                    case "":
                        Visit();
                        string accepts;
                        bool gzip=headers.TryGetValue("Accept-Encoding",out accepts)&&
                            Array.Exists(accepts.Split(','),value=>value.Trim().Equals("gzip",StringComparison.OrdinalIgnoreCase));
                        Send(s,"200 OK","text/html; charset=utf-8",gzip?compressedPage:page,
                            "Vary: Accept-Encoding\r\n"+(gzip?"Content-Encoding: gzip\r\n":""));break;
                    case "spool-surface.png":
                        Send(s,"200 OK","image/png",spoolSurface);break;
                    case "state":
                        Visit();Workbook active=source;
                        Send(s,"200 OK","text/plain; charset=utf-8",UTF8.GetBytes(active.Stamp()),trustedRead?SourceHeaders(active):"");break;
                    case "example":
                    case "book":
                        Visit();
                        if(!books.WaitOne(1500)){Send(s,"503 Service Unavailable","text/plain",UTF8.GetBytes("busy"));break;}
                        try{
                            // The optional, read-only example is requested only by an explicit action.
                            Workbook book = request == "example" ? new Workbook(exampleFolder, false) : source;
                            string revision;
                            byte[] body=book.Read(out revision);
                            if(body==null) Send(s,"503 Service Unavailable","text/plain; charset=utf-8",UTF8.GetBytes(revision),SourceHeaders(book));
                            else Send(s,"200 OK","application/octet-stream",body,"X-Workbook-Revision: "+revision+"\r\n"+SourceHeaders(book));
                        }finally{books.Release();}
                        break;
                    case "watch":
                        Watch(c,s);break;
                    default: Reject(s);break;
                }
            }
        }catch(Exception ex) {
           if(ex is OutOfMemoryException||ex is StackOverflowException)throw;
        }finally{c.Close();slots.Release();}
    }

    void Watch(TcpClient client,ReplyStream stream) {
        if(!streams.WaitOne(0)){Send(stream,"503 Service Unavailable","text/plain",UTF8.GetBytes("busy"));return;}
        Interlocked.Increment(ref viewers); Visit();
        try {
            Write(stream,"HTTP/1.1 200 OK\r\n"+SharedHeaders+"Content-Type: text/event-stream; charset=utf-8\r\nConnection: close\r\n\r\nretry: 1800\n\n");
            string old="";long pulse=0;
            while(!closing.WaitOne(0)){
                if(client.Client.Poll(0,SelectMode.SelectRead)) break;
                string id=source.Stamp();
                if(id!=old){Write(stream,"data: "+id+"\n\n");old=id;pulse=age.ElapsedMilliseconds;}
                else if(age.ElapsedMilliseconds-pulse>=9500){Write(stream,": active\n\n");pulse=age.ElapsedMilliseconds;}
                if(closing.WaitOne(650))break;
            }
        }finally{Visit();Interlocked.Decrement(ref viewers);streams.Release();}
    }
 }

 internal static class Program {
    const string Title="3D打印耗材管家";
    static string DesktopDirectory(){
        return Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory,Environment.SpecialFolderOption.DoNotVerify);
    }
    static string InstallationKey(string auditFolder){
        var folder=Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).ToUpperInvariant();
        if(auditFolder!=null)folder+="\nAUDIT\n"+auditFolder.ToUpperInvariant();
        using(var hasher=SHA256.Create()){
            var digest=hasher.ComputeHash(Encoding.UTF8.GetBytes(folder+"\n"+Environment.UserName));
            return @"Local\FilamentLocal."+BitConverter.ToString(digest,0,10).Replace("-","");
        }
    }
    static void OpenBrowser(string url){
        // Application mode creates a dedicated window, without taking over any existing tab.
        foreach (var browser in new[]{@"Google\Chrome\Application\chrome.exe", @"Microsoft\Edge\Application\msedge.exe"})
        foreach(var id in new[]{Environment.SpecialFolder.ProgramFiles,Environment.SpecialFolder.ProgramFilesX86,Environment.SpecialFolder.LocalApplicationData}){
            string basePath=Environment.GetFolderPath(id);
            if(String.IsNullOrEmpty(basePath))continue;
            string exe=Path.Combine(basePath,browser);
            if(!File.Exists(exe))continue;
            try{
                Process.Start(new ProcessStartInfo(exe,"--app="+url) {UseShellExecute=false, WorkingDirectory=Path.GetDirectoryName(exe)});
                return;
            }catch(System.ComponentModel.Win32Exception){}
        }
        Process.Start(new ProcessStartInfo(url){UseShellExecute=true});
    }

    // Inspection launches never touch the desktop UI. A required folder holds a fixture with
    // the default workbook. The simulated picker is also confined to that folder.
    static void Inspect(LocalApp app){
        var output=new StreamWriter(Console.OpenStandardOutput(),Encoding.ASCII){AutoFlush=true};
        output.WriteLine(app.Url);
        var input=new Thread(delegate(){
            try{
                var r=new StreamReader(Console.OpenStandardInput());
                for(;;){
                    var cmd=r.ReadLine();
                    if(cmd==null)return;
                    if(cmd=="exit"){app.Quit();return;}
                    if(cmd=="refresh")app.Reload();
                }
            }catch(IOException){}
        }){IsBackground=true};
        input.Start();
    }

    // The hidden shared-session check uses the same event and reload loop, with
    // a different key so a test can never signal the user's live installation.
    static int Run(string folder,bool audit,bool shared){
        bool first=true;
        using(var launch=shared?new EventWaitHandle(false,EventResetMode.AutoReset,
            InstallationKey(audit?folder:null)+".open",out first):null){
            if(!first){launch.Set();return 0;}
            using(var app=new LocalApp(folder,audit)){
                var clock=Stopwatch.StartNew();
                if(audit)Inspect(app);else OpenBrowser(app.Url);
                while(!app.Done()){
                    if(launch==null){Thread.Sleep(160);continue;}
                    if(launch.WaitOne(350)){
                        app.Reload();
                        if(!audit&&clock.ElapsedMilliseconds>=1800){
                            OpenBrowser(app.Url);
                            clock.Restart();
                        }
                    }
                }
            }
        }
        return 0;
    }

    [STAThread]
    static int Main(string[] args){
        bool audit=args.Length>0 && (args[0]=="--audit"||args[0]=="--audit-shared");
        try{
            if(audit){
                if(args.Length!=2 || String.IsNullOrWhiteSpace(args[1]))return 2;
                return Run(Path.GetFullPath(args[1]),true,args[0]=="--audit-shared");
            }
            if(args.Length!=0)return 2;
            return Run(DesktopDirectory(),false,true);
        }catch(Exception error){
            if(audit){
                var writer=new StreamWriter(Console.OpenStandardError(),new UTF8Encoding(false)){AutoFlush=true};
                writer.WriteLine(error.GetType().Name+": "+error.Message);
            }else{
                MessageBox.Show("无法启动耗材管家。请检查浏览器和本机网络权限。\r\n\r\n"+error.Message,Title,MessageBoxButtons.OK,MessageBoxIcon.Warning);
            }
            return 1;
        }
    }
 }
}
