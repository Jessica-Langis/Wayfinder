# Packs scene/src/*.png into scene/cabin-art.js (data URIs). Run from the project folder.
import base64
names={"room":"cabin-interior.png","phone":"cabin-phone.png","winter":"view-winter.png","spring":"view-spring.png","summer":"view-summer.png","autumn":"view-autumn.png","wreath":"xmas-wreath.png","sock1":"xmas-sock1.png","sock2":"xmas-sock2.png","sock3":"xmas-sock3.png"}
out='// Wayfinder cabin art: pixel-art layers as data URIs (so the scene also works from a file and can be saved as a postcard).\n// Sources are in scene/src/. Regenerate with: python scene/build-art.py\nwindow.WF_CABIN={\n'
out+=',\n'.join('  %s:"data:image/png;base64,%s"'%(k,base64.b64encode(open("scene/src/"+f,"rb").read()).decode()) for k,f in names.items())+'\n};\n'
open("scene/cabin-art.js","w").write(out)
