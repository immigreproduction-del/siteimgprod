// Lancement avec Node, dans le dépôt principal ou un worktree Git.
const fs=require("node:fs"),path=require("node:path"),{spawn,execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,"..");
const locations=[root];
try{
  const git=execFileSync("git",["rev-parse","--path-format=absolute","--git-common-dir"],{cwd:root,encoding:"utf8",windowsHide:true}).trim();
  locations.push(path.dirname(git));
}catch{}
const bins=locations.map(dir=>path.resolve(dir,"../kafmonde-app/node_modules/electron"));
const modulePath=bins.find(p=>fs.existsSync(path.join(p,"package.json")));
if(!modulePath)throw new Error("Le binaire Electron du dossier voisin kafmonde-app est nécessaire.");
const child=spawn(require(modulePath),[path.join(__dirname,"monde-bureau.cjs"),"--visite"],{cwd:root,stdio:"inherit",windowsHide:true});
child.on("exit",code=>{process.exitCode=code??1});
