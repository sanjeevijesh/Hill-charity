const fs=require('node:fs'),path=require('node:path');
const {webpack}=require('next/dist/compiled/webpack/webpack');
const resolve=name=>path.resolve(__dirname,name);
const tmp=path.resolve('.preview');
const builds=[false,true].map(server=>({
  mode:'production',target:server?'node':'web',entry:resolve(server?'render.jsx':'browser.jsx'),
  optimization:{minimize:false},
  output:{path:server?tmp:path.resolve('js'),filename:server?'render.cjs':'site.js'},
  module:{rules:[{test:/\.(tsx?|jsx)$/,exclude:/node_modules/,use:resolve('loader.cjs')}]},
  resolve:{extensions:['.tsx','.ts','.js','.jsx','.json'],alias:{'@':process.cwd(),'next/link':resolve('link.jsx')}},
  plugins:[new webpack.DefinePlugin({'process.env.NEXT_PUBLIC_HTML_PREVIEW':JSON.stringify('1')})],
  performance:{hints:false}
}));
webpack(builds,async (err,result)=>{
  if(err||result.hasErrors()){console.error(err||result.toString({all:false,errors:true}));process.exitCode=1;return}
  require(path.join(tmp,'render.cjs'));
  const min=await require('next/dist/compiled/terser').minify(fs.readFileSync('js/site.js','utf8'),{compress:false,mangle:true});
  fs.writeFileSync('js/site.js',min.code);
});
