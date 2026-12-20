import {spawnSync} from "node:child_process";
import {rm} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url),ts=require("typescript");
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../..");
const outDir=path.join(root,".test-dist");
const sourceFiles=[
 path.join(root,"lib/supabase/pagination.ts"),
 path.join(root,"lib/backup/zip-stream.ts"),
 path.join(root,"lib/seating/history.ts"),
 path.join(root,"lib/seating/reports.ts"),
];
const testFiles=["tests/pagination.test.cjs","tests/zip-stream.test.cjs","tests/backup-script.test.cjs","tests/seating-history.test.cjs","tests/seating-reports.test.cjs","tests/portals.test.cjs","tests/client-invites.test.cjs","tests/business-verification.test.cjs","tests/workspaces.test.cjs","tests/security-hardening.test.cjs","tests/public-website-invitation.test.cjs","tests/data-governance.test.cjs","tests/support-cases.test.cjs","tests/guest-safety-reports.test.cjs","tests/public-page-safety-reports.test.cjs","tests/event-data-rights.test.cjs","tests/public-showcase.test.cjs","tests/organizer-dashboard.test.cjs","tests/event-planning-tasks.test.cjs","tests/event-timeline.test.cjs"];
async function main(){
 await rm(outDir,{recursive:true,force:true});
 try{
  const program=ts.createProgram(sourceFiles,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,moduleResolution:ts.ModuleResolutionKind.Node10,rootDir:root,outDir,strict:true,skipLibCheck:true,noEmitOnError:true,types:[]});
  const diagnostics=ts.getPreEmitDiagnostics(program),emit=diagnostics.length===0?program.emit():{diagnostics:[]},allDiagnostics=[...diagnostics,...emit.diagnostics];
  if(allDiagnostics.length>0){
   process.stderr.write(ts.formatDiagnosticsWithColorAndContext(allDiagnostics,{getCurrentDirectory:()=>root,getCanonicalFileName:fileName=>fileName,getNewLine:()=> "\n"}));
   process.exitCode=1;return;
  }
  const result=spawnSync(process.execPath,["--test",...testFiles],{cwd:root,stdio:"inherit",windowsHide:true});
  if(result.error)throw result.error;
  process.exitCode=result.status??1;
 }finally{await rm(outDir,{recursive:true,force:true});}
}
main().catch(error=>{console.error("Regression test runner failed:",error);process.exitCode=1;});
