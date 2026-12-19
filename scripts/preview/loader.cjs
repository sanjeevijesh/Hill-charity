const ts=require('typescript');
module.exports=function(source){
  const output=ts.transpileModule(source,{reportDiagnostics:true,compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
  if(output.diagnostics.length) throw new Error(output.diagnostics.map(e=>e.messageText).join('\n'));
  return output.outputText;
};
