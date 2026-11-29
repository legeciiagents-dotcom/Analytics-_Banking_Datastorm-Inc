'use strict';
const {readFileSync,writeFileSync}=require('node:fs');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const file=name=>join(__dirname,name);
const read=name=>readFileSync(file(name),'utf8');
const hash=value=>'sha256-'+createHash('sha256').update(value).digest('base64');
const style=read('style.css'), script=read('demo.js');
if (/<\/style/i.test(style)||/<\/script/i.test(script)) throw new Error('Unsafe closing tag in a prototype asset.');
const html=read('index.html')
 .replace("style-src 'self'; script-src 'self'",`style-src '${hash(style)}'; script-src '${hash(script)}'`)
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>')
 .replace('<script defer src="demo.js"></script>','')
 .replace('</body>',()=>'<script>'+script+'</script>\n</body>');
writeFileSync(file('Connection-Lab.html'),html);
