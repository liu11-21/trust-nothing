// Single source for the room protocol and the bundled browser client.
export const NET_TRACKS = {
  coop_ghost:['NET-G1','NET-G2','NET-G3'],
  chaos:['NET-C1','NET-C2','NET-C3'],
  shared_fate:['NET-F1','NET-F2','NET-F3'],
  tournament:['NET-T1','NET-T2','NET-T3'],
  director:['NET-D1','NET-D2','NET-D3']
};
export function netTrack(mode,id){
  const pool=NET_TRACKS[mode]||NET_TRACKS.chaos;
  return pool.includes(id)?id:pool[0];
}
