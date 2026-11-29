import fs from 'node:fs';
const path='src/main.jsx';
let source=fs.readFileSync(path,'utf8');
const broken='className="modal-backdrop entry-modal-backdrop onMouseDown=';
if(!source.includes(broken)) throw new Error('Expected entry modal class markup was not found');
source=source.replace(broken,'className="modal-backdrop entry-modal-backdrop" onMouseDown=');
fs.writeFileSync(path,source);
