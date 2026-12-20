// Measure unmodified host snapshots. No network service is required.
import {gzipSync} from 'node:zlib';
import {createRoom,TICK_RATE} from '../src/server/rooms.mjs';

const rows=[];
for(const [mapSize,seats,world] of [
  ['standard',2,'desert'],['massive',8,'jungle']
]) {
  const room=createRoom(54521,{mapSize,seats,world});
  function measure(phase) {
    const json=JSON.stringify(room.snapshot());
    rows.push({mapSize,seats,world,phase,bytes:Buffer.byteLength(json),gzip:gzipSync(json).length});
  }
  function edge(seq,type) {
    if(!room.input(0,{seq,round:1,turn:0,action:{type}})) throw Error('Rejected '+type);
  }
  measure('opening');
  edge(1,'press');
  room.advance(TICK_RATE);
  edge(2,'release');
  room.advance(10);
  measure('in flight');
  room.advance(15*TICK_RATE);
  measure('after shot');
}
console.table(rows);
