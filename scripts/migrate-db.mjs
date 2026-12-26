import {configuration} from '../server/config.mjs';
import {openDatabase,migrate} from '../server/db.mjs';
const config=configuration();
if(!config.configured)throw Error('Configure the dedicated Swasthya database and encryption key before migration.');
const db=await openDatabase(config);
try{await migrate(db);console.log('Swasthya healthcare database schema ready.');}finally{await db.close();}
