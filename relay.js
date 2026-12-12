/* Relay link over a public MQTT broker (secure WebSocket). Used when a direct phone-to-screen
   connection can't get through the network, e.g. a phone on mobile data. Messages are tiny JSON. */
import mqtt from 'mqtt';
const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
export function openRelay(code,role,onMsg,onState){
  const dev=new URLSearchParams(location.search).get('mqtt');
  const list=dev?[dev]:BROKERS;let i=0,client=null,closed=false;
  const inTopic=`wanderlight/${code}/${role==='h'?'c':'h'}`,outTopic=`wanderlight/${code}/${role}`;
  const start=()=>{if(closed)return;const url=list[i%list.length];
    client=mqtt.connect(url,{clientId:`wl-${role}-${code}-${Math.random().toString(36).slice(2,8)}`,keepalive:30,reconnectPeriod:0,connectTimeout:6000,clean:true});
    client.on('connect',()=>{client.subscribe(inTopic,{qos:0});onState&&onState(true)});
    client.on('message',(t,buf)=>{try{onMsg(JSON.parse(buf.toString()))}catch(e){}});
    const retry=()=>{onState&&onState(false);if(closed)return;try{client.end(true)}catch(e){}i++;setTimeout(start,1500)};
    client.on('error',retry);client.on('close',()=>{if(client&&!client.connected)retry()})};
  start();
  return {send(o){try{if(client&&client.connected)client.publish(outTopic,JSON.stringify(o),{qos:0})}catch(e){}},
    get ready(){return !!(client&&client.connected)},close(){closed=true;try{client&&client.end(true)}catch(e){}}}}
