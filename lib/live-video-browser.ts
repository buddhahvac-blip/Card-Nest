/** Direct local-network pilot: no paid relay, third-party ICE server or recording. */
export function createPilotPeer(){return new RTCPeerConnection({iceServers:[]})}
export async function gatherDescription(peer:RTCPeerConnection,description:RTCSessionDescriptionInit){
 await peer.setLocalDescription(description);
 if(peer.iceGatheringState!=='complete')await new Promise<void>((resolve,reject)=>{
  const done=()=>{clearTimeout(timer);peer.removeEventListener('icegatheringstatechange',check)};
  const check=()=>{if(peer.iceGatheringState==='complete'){done();resolve()}};
  const timer=setTimeout(()=>{done();reject(Error('Could not gather direct network candidates. Try the same local network.'))},8000);
  peer.addEventListener('icegatheringstatechange',check);check();
 });
 const sdp=peer.localDescription?.sdp;
 if(!sdp)throw Error('No video connection description available.');
 return sdp;
}
export async function viewerOffer(peer:RTCPeerConnection){
 peer.addTransceiver('video',{direction:'recvonly'});peer.addTransceiver('audio',{direction:'recvonly'});
 return gatherDescription(peer,await peer.createOffer());
}
export async function hostAnswer(peer:RTCPeerConnection,offer:string,stream:MediaStream){
 await peer.setRemoteDescription({type:'offer',sdp:offer});
 const transceivers=peer.getTransceivers();
 if(transceivers.length!==2||!transceivers.some(t=>t.receiver.track.kind==='video')||!transceivers.some(t=>t.receiver.track.kind==='audio'))throw Error('Invalid viewer media request');
 for(const t of transceivers){const track=stream.getTracks().find(track=>track.kind===t.receiver.track.kind);await t.sender.replaceTrack(track??null);if(track)t.sender.setStreams(stream);t.direction=track?'sendonly':'inactive'}
 return gatherDescription(peer,await peer.createAnswer());
}
