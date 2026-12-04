import {cp,mkdir,rm} from 'node:fs/promises';
await rm('dist',{recursive:true,force:true});await mkdir('dist');for(const n of ['index.html','styles.css','src'])await cp(n,'dist/'+n,{recursive:true});
await cp('index.html','dist/404.html');
