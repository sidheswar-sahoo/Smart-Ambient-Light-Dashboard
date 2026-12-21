import {useEffect,useMemo,useRef,useState} from 'react';
import mqtt from 'mqtt';
import {Activity,Lightbulb,Sun,Zap,Gauge,SlidersHorizontal,RefreshCw,Clock3,Radio} from 'lucide-react';

const BROKER_URL = 'wss://broker.emqx.io:8084/mqtt';
const DATA_TOPIC = 'smartdimmer/data';
const CONTROL_TOPIC = 'smartdimmer/control';
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function Metric({icon,label,value,unit,note,tone}){return <article className="metric"><div className={'metric-icon '+tone}>{icon}</div><p>{label}</p><strong>{value}<small>{unit}</small></strong><label>{note}</label></article>}

export default function App(){
 const clientRef=useRef(null);
 const [connection,setConnection]=useState('Connecting');
 const [mode,setMode]=useState('AUTO'),[manual,setManual]=useState(150),[lux,setLux]=useState(null),[ldr,setLdr]=useState(null),[brightness,setBrightness]=useState(null),[ledOn,setLedOn]=useState(true),[history,setHistory]=useState([]),[updated,setUpdated]=useState(null),[lastError,setLastError]=useState('');
 useEffect(()=>{
  const client=mqtt.connect(BROKER_URL,{clientId:'ambient-dashboard-'+Math.random().toString(16).slice(2,10),clean:true,connectTimeout:10000,reconnectPeriod:3000,keepalive:30});
  clientRef.current=client;
  client.on('connect',()=>{setConnection('Connected');setLastError('');client.subscribe(DATA_TOPIC,{qos:0},err=>{if(err)setLastError('Subscribe failed: '+err.message);});});
  client.on('reconnect',()=>setConnection('Reconnecting'));
  client.on('offline',()=>setConnection('Offline'));
  client.on('error',err=>{setConnection('Error');setLastError(err.message);});
  client.on('message',(topic,message)=>{
   if(topic!==DATA_TOPIC)return;
   try{const data=JSON.parse(message.toString());
    if(Number.isFinite(Number(data.ldr)))setLdr(Number(data.ldr));
    if(Number.isFinite(Number(data.brightness)))setBrightness(Number(data.brightness));
    if(Number.isFinite(Number(data.lux)))setLux(Number(data.lux));
    if(typeof data.ledOn==='boolean')setLedOn(data.ledOn);
    if(typeof data.mode==='string')setMode(data.mode);
    if(Number.isFinite(Number(data.brightness)))setHistory(old=>[...old.slice(-17),clamp(Number(data.brightness),0,255)]);
    setUpdated(new Date());
   }catch(e){setLastError('Received invalid MQTT JSON payload.');}
  });
  return ()=>{client.end(true);clientRef.current=null;};
 },[]);
 const publish=(message)=>{
  const client=clientRef.current;
  if(client?.connected)client.publish(CONTROL_TOPIC,String(message),{qos:0},err=>{if(err)setLastError('Publish failed: '+err.message);});
  else setLastError('MQTT is not connected. Control command was not sent.');
 };
 const chooseMode=(next)=>{setMode(next);if(next==='AUTO')publish('AUTO');else publish('MANUAL:'+manual);};
 const changeManual=(value)=>{setManual(value);if(mode==='MANUAL'&&ledOn)publish('MANUAL:'+value);};
 const togglePower=()=>{const next=!ledOn;setLedOn(next);publish(next?'ON':'OFF');};
 const average=useMemo(()=>history.length?Math.round(history.reduce((a,b)=>a+b,0)/history.length):0,[history]);
 const points=useMemo(()=>history.length>1?history.map((v,i)=>`${i/(history.length-1)*100},${100-v/255*82}`).join(' '):'0,100 100,100',[history]);
 const statusClass=connection==='Connected'?'connected':'disconnected';
 return <div className="layout">
  <aside className="sidebar"><div className="brand"><div className="brandicon"><Lightbulb/></div><div><b>Ambient<span>IQ</span></b><small>SMART LIGHTING</small></div></div><p className="navlabel">WORKSPACE</p><div className="nav active"><Gauge/> Overview</div><div className="nav"><Activity/> Live analytics</div><div className="nav"><SlidersHorizontal/> Device controls</div><div className="sidebottom"><div className="device"><Zap/><div><b>ESP32 Dimmer</b><small>Wokwi prototype</small></div><i/></div><small>SMART AMBIENT LIGHT DIMMER</small></div></aside>
  <main><header><div><label className="eyebrow">SMART HOME / DEVICES / ESP32</label><h1>Ambient Light Dashboard</h1><p>Monitor your surroundings and control LED brightness.</p></div><div className="topright"><span className={'demo '+statusClass}><i/> MQTT {connection}</span><button className="refresh" onClick={()=>{setConnection(clientRef.current?.connected?'Connected':'Reconnecting');clientRef.current?.reconnect()}}><RefreshCw size={17}/></button><div className="avatar">S</div></div></header>
   <div className="notice"><Radio/><div><b>{connection==='Connected'?'Live MQTT connection':'Waiting for MQTT connection'}</b><p>{connection==='Connected'?'Receiving ESP32 sensor readings. Dashboard controls publish to the ESP32.':'Start the Wokwi simulation and check the MQTT broker connection.'}{lastError?' '+lastError:''}</p></div><span>{connection==='Connected'?'LIVE':'MQTT'}</span></div>
   <div className="sectionhead"><div><h2>Live overview</h2><p>Current readings received from your ESP32</p></div><small><Clock3 size={13}/> {updated?`Updated ${updated.toLocaleTimeString()}`:'Waiting for first message'}</small></div>
   <section className="metrics">
    <Metric icon={<Sun/>} label="Ambient light" value={lux===null?'—':lux.toLocaleString()} unit="lux" note="From ESP32 telemetry" tone="amber"/>
    <Metric icon={<Activity/>} label="LDR sensor value" value={ldr===null?'—':ldr.toLocaleString()} unit="/ 4095" note="Analog input · GPIO 34" tone="blue"/>
    <Metric icon={<Lightbulb/>} label="LED brightness" value={brightness===null?'—':(ledOn?brightness:0)} unit="/ 255" note={ledOn?'LED output active':'LED switched off'} tone="purple"/>
    <Metric icon={<Zap/>} label="Average brightness" value={history.length?average:'—'} unit="/ 255" note="Recent MQTT samples" tone="green"/>
   </section>
   <section className="columns">
    <article className="panel chartpanel"><div className="panelhead"><div><h3>Brightness activity</h3><p>Recent LED brightness readings</p></div><span className="live"><i/> MQTT DATA</span></div><div className="legend"><span><i/> LED brightness</span><span>0–255 scale</span></div><div className="chartbox"><div className="axis"><span>255</span><span>190</span><span>128</span><span>64</span><span>0</span></div><svg viewBox="0 0 100 100" preserveAspectRatio="none"><line x1="0" y1="18" x2="100" y2="18"/><line x1="0" y1="38" x2="100" y2="38"/><line x1="0" y1="58" x2="100" y2="58"/><line x1="0" y1="78" x2="100" y2="78"/><polyline points={points}/></svg></div><div className="chartfoot"><span>Earlier</span><span>Now</span></div></article>
    <article className="panel controls"><div className="panelhead"><div><h3>LED control</h3><p>Send commands to your ESP32</p></div><div className="bulb"><Lightbulb/></div></div><div className="modes"><button className={mode==='AUTO'?'chosen':''} onClick={()=>chooseMode('AUTO')}><Sun/> Auto</button><button className={mode==='MANUAL'?'chosen':''} onClick={()=>chooseMode('MANUAL')}><SlidersHorizontal/> Manual</button></div><div className="brightness"><span>Brightness level</span><b>{brightness===null?manual:(ledOn?brightness:0)}<small> / 255</small></b></div><input type="range" min="0" max="255" value={manual} disabled={mode!=='MANUAL'||!ledOn} onChange={e=>changeManual(+e.target.value)}/><div className="rangefoot"><span>0 · OFF</span><span>255 · MAX</span></div><hr/><div className="power"><div><b>LED power</b><small>GPIO 18 · PWM output</small></div><button aria-label="Toggle LED power" className={'switch '+(ledOn?'on':'')} onClick={togglePower}><i/></button></div><div className="hint">{mode==='AUTO'?'Automatic mode lets the ESP32 adjust brightness using the LDR.':'Manual mode sends the slider value to the ESP32.'}</div></article>
   </section>
   <section className="columns bottom"><article className="panel"><div className="panelhead"><div><h3>Environment</h3><p>Light condition estimate</p></div><div className="bulb"><Sun/></div></div><div className="meter"><div><i style={{width:`${lux===null?0:Math.min(100,lux/12)}%`}}/></div><footer><span>Dark</span><span>Normal</span><span>Bright</span></footer></div><p className="condition"><i/>{lux===null?'Waiting for sensor data':lux<150?'Dark surroundings':lux<600?'Moderate ambient light':'Bright surroundings'}</p></article>
    <article className="panel"><div className="panelhead"><div><h3>Device information</h3><p>Prototype configuration</p></div><div className="bulb"><Zap/></div></div><div className="info"><span>Controller</span><b>ESP32</b></div><div className="info"><span>Light sensor</span><b>LDR · GPIO 34</b></div><div className="info"><span>LED output</span><b>GPIO 18 · PWM</b></div><div className="info"><span>Data transport</span><b className={statusClass}>MQTT · {connection}</b></div></article>
   </section><footer className="pagefoot">AmbientIQ · Smart Ambient Light Dimmer · MQTT topics: {DATA_TOPIC} / {CONTROL_TOPIC}</footer>
  </main>
 </div>
}
