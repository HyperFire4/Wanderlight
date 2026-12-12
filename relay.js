/* Relay link over public MQTT brokers (secure WebSocket), used when a direct phone-to-screen
   connection can't get through. Both sides join every broker at once and use whichever path is
   fastest; each message carries a sequence number so late duplicates are dropped. */
import mqtt from 'mqtt';
const BROKERS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt','wss://test.mosquitto.org:8081'];
export function openRelay(code,role,onMsg,onState){
  const dev=new URLSearchParams(location.search).get('mqtt');
  const list=dev?[dev]:BROKERS;let closed=false,seqOut=0,seqIn=-1;const clients=[];
  const inTopic=`wanderlight/${code}/${role==='h'?'c':'h'}`,outTopic=`wanderlight/${code}/${role}`;
  const open=url=>{if(closed)return;const c=mqtt.connect(url,{clientId:`wl-${role}-${code}-${Math.random().toString(36).slice(2,8)}`,keepalive:20,reconnectPeriod:3000,connectTimeout:6000,clean:true,queueQoSZero:false});
    c.on('connect',()=>{c.subscribe(inTopic,{qos:0});onState&&onState(true)});
    c.on('message',(t,buf)=>{try{const m=JSON.parse(buf.toString());if(typeof m.q==='number'){if(m.q<=seqIn&&seqIn-m.q<5000)return;seqIn=m.q}onMsg(m)}catch(e){}});
    c.on('error',()=>{});clients.push(c)};
  list.forEach(open);
  return {send(o){if(closed)return;o.q=seqOut++;const s=JSON.stringify(o);for(const c of clients)if(c.connected){try{c.publish(outTopic,s,{qos:0})}catch(e){}}},
    get ready(){return clients.some(c=>c.connected)},close(){closed=true;for(const c of clients)try{c.end(true)}catch(e){}}}}
