"""Create the local-only desktop launcher. All generated files go to audit/desktop-build."""
from pathlib import Path
import hashlib
import os
import sys
import subprocess
if sys.version_info < (3, 10):
    raise SystemExit("Build requires Python 3.10+.")
if sys.platform != "win32":
    raise SystemExit("Build on Windows with .NET Framework 4.8.")
try:
    from PIL import Image, ImageDraw
except ImportError as exc:
    raise SystemExit("Pillow is required to build the application icon. See BUILD.md.") from exc

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
sys.path.insert(0,str(ROOT))
from build import build, VERSION, SAMPLE, example_bytes, source_digest

def logo(destination):
    # The same gold spool mark as in the header, drawn directly at icon scale.
    n=1024
    bg=Image.new("RGBA",(n,n))
    mask=Image.new("L",(n,n),0)
    ImageDraw.Draw(mask).rounded_rectangle((12,12,n-12,n-12),230,fill=255)
    g=ImageDraw.Draw(bg)
    for i in range(n):
        t=i/(n-1)
        g.line([(0,i),(n,i)],fill=(int(182-54*t),int(39-21*t),int(28-5*t)))
    bg.putalpha(mask)
    gold=(255,215,103,255)
    g.rounded_rectangle((30,30,994,994),215,outline=(228,94,56),width=11)
    g.line([(458,833),(856,833)],fill=gold,width=55)
    g.arc((785,719,949,860),-86,90,fill=gold,width=55)
    g.ellipse((844,719,889,765),fill=gold)
    def ring(radius,width,shade=gold):
        x,y=463,486
        g.ellipse((x-radius,y-radius,x+radius,y+radius),outline=shade,width=width)
    ring(375,62)
    ring(286,16,(255,228,142,255))
    ring(157,57)
    for degrees in range(0,360,60):
        g.arc((214,237,712,735),degrees+10,degrees+50,fill=(255,225,133),width=59)
    g.ellipse((420,443,506,529),fill=(255,233,156))
    bg.save(destination,format='ICO',sizes=[(j,j) for j in (16,20,24,32,40,48,64,96,128,256)])

if __name__=="__main__":
    output=ROOT/"audit"/"desktop-build"
    output.mkdir(parents=True,exist_ok=True)
    resource=output/"page.html"
    build(resource)
    html=resource.read_text(encoding="utf-8")
    if any(s in html for s in ("showOpenFilePicker","window.openai","type=\"file\"","createWritable(","fm-input","skuId=")):
        raise ValueError("Unexpected desktop asset")
    icon=output/"manager.ico"
    logo(icon)
    framework=Path(os.environ["WINDIR"])/"Microsoft.NET"
    csc=next((framework/arch/"v4.0.30319"/"csc.exe" for arch in ("Framework64","Framework")
               if (framework/arch/"v4.0.30319"/"csc.exe").is_file()),None)
    if not csc:raise SystemExit("Microsoft .NET Framework C# compiler unavailable.")
    exe=output/"FilamentManager.exe"
    version=output/"Version.cs"
    version.write_text(
        "using System.Reflection;\n"
        f'[assembly:AssemblyVersion("{VERSION}.0")]\n'
        f'[assembly:AssemblyFileVersion("{VERSION}.0")]\n'
        f'[assembly:AssemblyInformationalVersion("{VERSION}")]\n',encoding="utf-8")
    temp=output/"temp"
    temp.mkdir(exist_ok=True)
    env={**os.environ,"TEMP":str(temp),"TMP":str(temp)}
    subprocess.run([str(csc),"/nologo","/noconfig","/target:winexe","/platform:x64","/codepage:65001",
                    "/optimize+","/warn:4","/warnaserror+","/utf8output","/debug-",
                    "/reference:System.dll","/reference:System.Core.dll","/reference:System.Windows.Forms.dll",
                    "/win32icon:"+str(icon),"/resource:"+str(resource)+",Manager.Page",
                    "/resource:"+str(ROOT/"assets"/"spool-surface.png")+",Manager.SpoolSurface",
                    "/out:"+str(exe),str(version),str(HERE/"Launcher.cs")],
                    cwd=output,env=env,check=True,creationflags=subprocess.CREATE_NO_WINDOW)
    sample=output/"examples"/SAMPLE.name
    sample.parent.mkdir(parents=True,exist_ok=True)
    demo=example_bytes()
    if sample.exists() and sample.read_bytes()!=demo:
        raise SystemExit("Refusing to overwrite a different workbook in the build folder.")
    sample.write_bytes(demo)
    checksum=hashlib.sha256(exe.read_bytes()).hexdigest()
    (output/"build.sha256").write_text(source_digest()+" "+checksum+"\n",encoding="ascii")
    print(exe,exe.stat().st_size)
