'use strict';
const by=id=>document.getElementById(id);
const workspace=window.incv6Workspace;
const reportPayload=id=>workspace?workspace.payload(id):JSON.parse(by(id).textContent);
const tCellSizeStudy='https://doi.org/10.1016/j.medengphy.2016.11.011';
const nih3t3Pilot=reportPayload('nih3t3CpmData');
const nih3t3MaxExtent=nih3t3Pilot?.frames.reduce((extent,frame)=>{
  for(const cell of frame.cells){
    for(const [x,y] of cell.outline) extent=Math.max(extent,2*Math.abs(x),3*Math.abs(y));
  }
  return extent;
},nih3t3Pilot.seedDiameterUm);
const cultureProfiles={
  bead:{label:'Polyethylene beads · reference'},
  'primary-resting':{label:'Primary T cells · resting',diameter:6.1,cellDensity:1080,medium:'tcell',shapeSource:tCellSizeStudy,
    note:'Suspension profile. Size and density use published resting CD8⁺ cell examples from separate studies.'},
  'primary-activated':{label:'Primary T cells · activated',diameter:9.7,cellDensity:1050,medium:'tcell',shapeSource:tCellSizeStudy,
    note:'Suspension profile. Size and density use examples about two days after activation.'},
  jurkat:{label:'Jurkat E6-1',diameter:15,cellDensity:1050,medium:'rpmi',shapeSource:'https://www.atcc.org/products/aii/tib-152',
    note:'Suspension profile. Diameter is a scenario value within a published size range. Density is assumed. Reference medium is RPMI-1640 with 10% FBS.'},
  hek293t:{label:'HEK-293T',diameter:16,cellDensity:1050,medium:'dmem',adherent:true,
    shapeSource:'https://doi.org/10.1002/cm.21735',
    spread:cultureSpreadShape('irregular, flattened outline',4,1.92,1.34,[.98,.84,1.10,.88,1.14,.73,.98,1.05,.81,1.06]),
    note:'Adherent profile. Detached diameter is approximate and density is assumed. Reference medium is DMEM with 10% heat-inactivated FBS and the specified glutamine supplementation.'},
  t47d:{label:'T-47D',diameter:18,cellDensity:1050,medium:'rpmi',adherent:true,
    shapeSource:'https://pmc.ncbi.nlm.nih.gov/articles/PMC1285185/',
    spread:cultureSpreadShape('rounded polygonal outline',3,1.68,1.45,[1,1.12,1.12,1,1.12,1.12]),
    note:'Adherent profile. The rounded diameter is approximate and density is assumed. Reference medium is RPMI-1640 with 10% FBS and insulin. The fluid preset uses RPMI with 10% FBS reference measurements.'},
  'cho-k1':{label:'CHO-K1',diameter:15,cellDensity:1050,medium:'f12k',adherent:true,
    shapeSource:'https://doi.org/10.1002/bit.28095',
    spread:cultureSpreadShape('elongated outline',1.5,2.35,.96,[1.1,.86,.91,.86,1.06,.83,.96,.86]),
    note:'Adherent profile. Size and density are scenario assumptions. Reference medium is F-12K with 10% FBS.'},
  nih3t3:{label:'NIH/3T3 fibroblasts',diameter:16,cellDensity:1050,medium:'dmem',adherent:true,
    shapeSource:'https://www.atcc.org/resources/application-notes/a-novel-nih-3t3-clonal-derivative-re-developed-as-a-cell-model-for-contact-inhibition-research',
    spread:cultureSpreadShape('spindle-shaped fibroblast outline',2,2.65,.86,[1.13,.76,.93,.76,1.08,.73,1.03,.77]),
    note:'Adherent mouse fibroblasts. Freshly seeded outlines are rounded and become spindle-shaped after modeled attachment. Seed diameter, density and spreading time are scenario assumptions.'},
  c2c12:{label:'C2C12 muscle cells',diameter:15,cellDensity:1050,medium:'dmem',adherent:true,
    shapeSource:'https://www.atcc.org/products/crl-1772',
    spread:cultureSpreadShape('elongated myoblast outline',2.5,2.20,.92,[1.08,.84,.99,.86,1.04,.82,1.00,.86]),
    myotube:cultureSpreadShape('elongated myotube outline',2.5,5.6,1.05,[1,.99,1,.99,1,.99,1,.99]),
    note:'Adherent mouse skeletal myoblasts. The illustrated differentiation scenario shows elongated, fused myotubes after days of differentiation. Seed diameter, density and appearance timing are assumptions.'}
};
const referenceFluid={density:1000,viscosity:1,tension:72};
const cultureMedia={
  water:{label:'Water-like reference',...referenceFluid,note:'Reference assumptions.'},
  dmem:{label:'High-glucose DMEM + 10% FBS',density:1009,viscosity:.930,tension:72,
    note:'Published density and viscosity for this reference formulation at 37 °C. Surface tension is assumed.'},
  rpmi:{label:'RPMI-1640 + 10% FBS',density:1007,viscosity:.958,tension:72,
    note:'Published density and viscosity for this reference formulation at 37 °C. Surface tension is assumed.'},
  f12k:{label:'F-12K + 10% FBS',...referenceFluid,note:'Water-like estimates. Use Custom medium to enter measured properties.'},
  tcell:{label:'T-cell medium · protocol-specific',...referenceFluid,note:'Water-like estimates. Use Custom medium to enter measured properties.'},
  custom:{label:'Custom medium',note:'User-defined scenario properties.'}
};
const cultureColors=['#a7eadc','#ffbd80','#8eb9ff'];
const culturePreferences={type:'bead',state:'age',medium:null,age:0,midpoint:2,fixed:50,
  custom:{...referenceFluid},dimensions:new Map(),fills:new Map(),spreadHours:new Map(),
  muscleStage:'growth',differentiationStartDays:2};
const cultureStates={age:'Estimate from seeding age',mobile:'Unattached · settling allowed',
  mixed:'Set initially attached fraction',attached:'Fully attached',suspended:'Suspension culture'};

function cultureUsesNih3t3Pilot(config){
  return Boolean(nih3t3Pilot&&config?.type==='nih3t3');
}
function nih3t3Frame(config,attachedSeconds){
  const frames=nih3t3Pilot.frames;
  const pilotSeconds=attachedSeconds*nih3t3Pilot.referenceHalfSeconds/config.spreadHalfSeconds;
  let lower=0,upper=frames.length-1;
  while(lower<upper){
    const middle=Math.ceil((lower+upper)/2);
    if(frames[middle].seconds<=pilotSeconds) lower=middle;
    else upper=middle-1;
  }
  return frames[lower];
}
function appendNih3t3Outline(ctx,x,y,scale,outline,angle=0){
  const c=scale*Math.cos(angle),s=scale*Math.sin(angle);
  outline.forEach(([dx,dy],i)=>{
    const px=x+c*dx-s*dy,py=y+s*dx+c*dy;
    if(i===0) ctx.moveTo(px,py);
    else ctx.lineTo(px,py);
  });
  ctx.closePath();
}

function formatCultureAge(seconds){
  const tenths=Math.round(seconds*10);
  const days=Math.floor(tenths/864000),hours=Math.floor(tenths/36000)%24,minutes=Math.floor(tenths/600)%60;
  return (days?days+' d ':'')+(days||hours?hours+' h ':'')+minutes+' min '+((tenths%600)/10).toFixed(1)+' s';
}

function cultureSpreadShape(label,halfHours,x,y,radii){
  const step=2*Math.PI/radii.length;
  const vertices=radii.map((scale,i)=>[Math.cos(step*i),Math.sin(step*i),scale]);
  // Compensate for the rounded joins so the outline starts at the suspended diameter.
  const roundScale=1/(.75+.25*Math.cos(step));
  return {label,halfHours,x,y,vertices,roundScale};
}
function muscleFusionProgress(config,timeSinceSeeding){
  if(config.muscleStage!=='differentiate') return 0;
  const daysInDifferentiation=timeSinceSeeding/86400-config.differentiationStartDays;
  return Math.max(0,Math.min(1,(daysInDifferentiation-1)/4));
}
function cultureMyotubeOutline(profile,fusion){
  const {spread,myotube}=profile;
  return {...myotube,x:spread.x+(myotube.x-spread.x)*fusion,y:spread.y+(myotube.y-spread.y)*fusion,
    vertices:spread.vertices.map(([x,y,r],i)=>[x,y,r+(myotube.vertices[i][2]-r)*fusion])};
}
function appendCultureOutline(ctx,x,y,radius,shape,progress,angle=0){
  if(!shape||progress<.001){
    ctx.moveTo(x+radius,y);
    ctx.arc(x,y,radius,0,2*Math.PI);
    return;
  }
  const width=radius*(shape.roundScale+progress*(shape.x-shape.roundScale));
  const height=radius*(shape.roundScale+progress*(shape.y-shape.roundScale));
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const vertices=shape.vertices.map(([dirX,dirY,factor])=>{
    const scale=1+progress*(factor-1);
    const dx=width*scale*dirX,dy=height*scale*dirY;
    return [x+dx*cos-dy*sin,y+dx*sin+dy*cos];
  });
  const first=vertices[0],last=vertices[vertices.length-1];
  ctx.moveTo((last[0]+first[0])/2,(last[1]+first[1])/2);
  vertices.forEach(([x,y],i)=>{
    const next=vertices[(i+1)%vertices.length];
    ctx.quadraticCurveTo(x,y,(x+next[0])/2,(y+next[1])/2);
  });
  ctx.closePath();
}
function drawCulturePreview(canvas,diameter,shape,progress,category,pixelsPerMicron,caption,showNuclei=false,contour=null){
  const ctx=canvas.getContext('2d');
  const {width,height}=canvas;
  ctx.clearRect(0,0,width,height);
  ctx.fillStyle=cultureColors[category];
  ctx.beginPath();
  if(contour) appendNih3t3Outline(ctx,width/2,37,diameter*pixelsPerMicron/nih3t3Pilot.seedDiameterUm,contour);
  else appendCultureOutline(ctx,width/2,37,diameter*pixelsPerMicron/2,shape,progress);
  ctx.fill();
  if(showNuclei){
    const axis=diameter*pixelsPerMicron*(1+(shape.x-1)*progress);
    ctx.fillStyle='#385891';
    for(const offset of [-.25,-.08,.09,.26]){
      ctx.beginPath();
      ctx.ellipse(width/2+axis*offset,37+offset*8,2.6,1.75,0,0,2*Math.PI);
      ctx.fill();
    }
  }

  const left=12,y=height-14,right=left+10*pixelsPerMicron;
  ctx.strokeStyle='#c6d7df';
  ctx.lineWidth=1;
  ctx.beginPath();
  ctx.moveTo(left,y-2);ctx.lineTo(left,y+2);
  ctx.moveTo(left,y);ctx.lineTo(right,y);
  ctx.moveTo(right,y-2);ctx.lineTo(right,y+2);
  ctx.stroke();
  ctx.fillStyle='#d7e7e9';
  ctx.font='10px system-ui';
  ctx.fillText('10 µm',right+6,y+3);
  canvas.setAttribute('aria-label',caption);
}
function mountCultureControls(getLayout,onChange){
  const type=by('cultureType'), state=by('cultureState'), medium=by('cultureMedium');
  const age=by('cultureAge'), diameter=by('cultureDiameter'), cellDensity=by('cultureCellDensity');
  const fill=by('cultureFill'), midpoint=by('cultureMidpoint'), fixed=by('cultureFixed');
  const spreadHalf=by('cultureSpreadHalf');
  const muscleStage=by('cultureMuscleStage'), differentiationStart=by('cultureDifferentiationStart');
  const density=by('cultureDensity'), viscosity=by('cultureViscosity'), tension=by('cultureTension');
  const preferences=culturePreferences;
  const profile=()=>cultureProfiles[type.value];
  const plateKey=()=>by('replayLabware').value;
  const mediumKey=()=>preferences.medium||profile().medium;
  const dimensions=()=>preferences.dimensions.get(type.value)||profile();
  const spreadHours=()=>preferences.spreadHours.get(type.value)??profile().spread?.halfHours;
  let morphologyKey='';
  function options(select,entries){
    select.replaceChildren(...entries.map(([key,label])=>new Option(label,key)));
  }
  options(type,Object.entries(cultureProfiles).map(([key,{label}])=>[key,label]));
  options(medium,Object.entries(cultureMedia).map(([key,{label}])=>[key,label]));
  type.value=preferences.type;
  function fluid(){
    const key=mediumKey();
    return key==='custom'?preferences.custom:cultureMedia[key];
  }
  function config(){
    if(type.value==='bead') return null;
    const layout=getLayout();
    const fillMl=preferences.fills.get(plateKey())??layout?.fillMl??null;
    const depthMm=layout&&fillMl!==null?1000*fillMl/layout.areaMm2:null;
    const {density,viscosity,tension}=fluid();
    const {diameter,cellDensity}=dimensions();
    return {type:type.value,state:profile().adherent?preferences.state:'suspended',
      ageSeconds:preferences.age*60,midpointSeconds:preferences.midpoint*3600,spreadHalfSeconds:(spreadHours()??0)*3600,
      fixedFraction:preferences.fixed/100,diameter,cellDensity,fillMl,depthMm,density,viscosity,tension,
      muscleStage:type.value==='c2c12'?preferences.muscleStage:'growth',
      differentiationStartDays:preferences.differentiationStartDays,
      seated:by('replaySegment').value==='seated'};
  }
  function refresh(){
    const live=type.value!=='bead';
    for(const id of ['cultureSettings','cultureCaption','cultureLegend','cultureReadout','cultureMorphology']) by(id).hidden=!live;
    by('replayBeadSpec').hidden=live;
    by('replayWellCaption').hidden=live;
    by('replayReset').textContent=live?'Reset cells':'Reset beads';
    const transportPattern=by('replaySegment').querySelector('[value="moving-pattern"]');
    transportPattern.textContent=live?'Moving on robot · pattern reference range':'Moving on robot · Pattern illustration';
    if(!live) return;
    const {adherent,note}=profile(), layout=getLayout();
    const muscle=type.value==='c2c12', differentiating=muscle&&preferences.muscleStage==='differentiate';
    by('culturePilotAssumptions').hidden=!(nih3t3Pilot&&type.value==='nih3t3');
    const states=adherent?['age','mobile','mixed','attached']:['suspended'];
    options(state,states.map(key=>[key,cultureStates[key]]));
    state.value=adherent?preferences.state:'suspended';
    medium.value=mediumKey();
    age.value=preferences.age;
    muscleStage.value=preferences.muscleStage;
    differentiationStart.value=preferences.differentiationStartDays;
    by('cultureMuscleStageControl').hidden=!muscle;
    by('cultureDifferentiationStartControl').hidden=!differentiating;
    by('cultureDaySeven').hidden=!differentiating;
    by('cultureMuscleNote').hidden=!muscle;
    diameter.value=dimensions().diameter;
    cellDensity.value=dimensions().cellDensity;
    fill.value=preferences.fills.get(plateKey())??'';
    fill.placeholder=layout?.fillMl??'Enter volume';
    if(layout) fill.max=(layout.areaMm2*layout.wellDepthMm/1000).toFixed(2);
    midpoint.value=preferences.midpoint;
    spreadHalf.value=spreadHours()??'';
    fixed.value=preferences.fixed;
    density.value=preferences.custom.density;
    viscosity.value=preferences.custom.viscosity;
    tension.value=preferences.custom.tension;
    by('cultureProfileNote').textContent=note;
    by('cultureMidpointControl').hidden=state.value!=='age';
    by('cultureFixedControl').hidden=state.value!=='mixed';
    by('cultureSpreadHalfControl').hidden=!adherent;
    by('cultureCustom').hidden=medium.value!=='custom';
    const props=fluid();
    by('cultureMediumReadout').textContent=props.density+' kg/m³ · '+props.viscosity.toFixed(3)+' mPa·s · '+props.tension+' mN/m. '+cultureMedia[medium.value].note;
  }
  function update(){
    refresh();
    onChange();
  }
  function setNumber(input,previous,save,allowEmpty=false){
    input.onchange=()=>{
      if(allowEmpty&&input.value==='') save(null);
      else if(!input.validity.badInput&&Number.isFinite(input.valueAsNumber)){
        save(Math.max(Number(input.min),Math.min(Number(input.max),input.valueAsNumber)));
      }else save(previous());
      update();
    };
  }
  type.onchange=()=>{preferences.type=type.value;update();};
  state.onchange=()=>{preferences.state=state.value;update();};
  medium.onchange=()=>{preferences.medium=medium.value;update();};
  muscleStage.onchange=()=>{preferences.muscleStage=muscleStage.value;update();};
  setNumber(age,()=>preferences.age,value=>{preferences.age=value;});
  setNumber(midpoint,()=>preferences.midpoint,value=>{preferences.midpoint=value;});
  setNumber(spreadHalf,spreadHours,value=>{preferences.spreadHours.set(type.value,value);});
  setNumber(differentiationStart,()=>preferences.differentiationStartDays,value=>{preferences.differentiationStartDays=value;});
  setNumber(fixed,()=>preferences.fixed,value=>{preferences.fixed=value;});
  for(const [input,key] of [[diameter,'diameter'],[cellDensity,'cellDensity']]){
    setNumber(input,()=>dimensions()[key],value=>{
      const current=dimensions();
      preferences.dimensions.set(type.value,{diameter:current.diameter,cellDensity:current.cellDensity,[key]:value});
    });
  }
  for(const [input,key] of [[density,'density'],[viscosity,'viscosity'],[tension,'tension']]){
    setNumber(input,()=>preferences.custom[key],value=>{preferences.custom[key]=value;});
  }
  setNumber(fill,()=>preferences.fills.get(plateKey())??null,value=>{
    if(value===null) preferences.fills.delete(plateKey());
    else preferences.fills.set(plateKey(),value);
  },true);
  by('cultureFresh').onclick=()=>{preferences.age=0;update();};
  by('cultureFourHours').onclick=()=>{preferences.age=240;update();};
  by('cultureDaySeven').onclick=()=>{preferences.age=7*24*60;update();};
  function showNih3t3Morphology(config,category,attached,meanAttachedSeconds){
    const frame=nih3t3Frame(config,meanAttachedSeconds);
    const key=[config.type,config.diameter,category,frame.mcs].join('|');
    if(key===morphologyKey) return;
    morphologyKey=key;
    const seed=nih3t3Pilot.frames[0].cells[0],current=frame.cells[0];
    const diameterFactor=config.diameter/nih3t3Pilot.seedDiameterUm;
    const scale=Math.min(2.4,107/(diameterFactor*nih3t3MaxExtent));
    const atSeeding=by('cultureSeedShape'), atPlayhead=by('culturePlayheadShape');
    atSeeding.dataset.engine='compucell3d';
    atPlayhead.dataset.engine='compucell3d';
    atPlayhead.dataset.mcs=String(frame.mcs);
    const description=attached
      ?'NIH/3T3 '+(current.aspect>=1.5?'spindle-shaped contour.':'contour during early spreading.')
      :'Rounded cells before attachment.';
    drawCulturePreview(atSeeding,config.diameter,null,0,0,scale,'At seeding, '+config.diameter+' µm CompuCell3D contour',false,seed.outline);
    drawCulturePreview(atPlayhead,config.diameter,null,0,category,scale,'At playhead. '+description,false,current.outline);
    by('cultureShapeNote').textContent=description+' Seed diameter '+config.diameter+' µm.';
    const info=by('culturePilotInfo');
    info.hidden=false;
    info.textContent=nih3t3Pilot.engine+' · saved MCS '+frame.mcs+' of '+nih3t3Pilot.frames.at(-1).mcs+
      ' · projected area '+Math.round(current.areaUm2*diameterFactor**2)+' µm² · aspect ratio '+current.aspect.toFixed(2)+
      '. Representative cell at '+formatCultureAge(meanAttachedSeconds)+' mean time since modeled attachment.';
    by('cultureShapeSource').href=profile().shapeSource;
  }
  function showMorphology(config,suspended,settled,attached,meanSpread,elapsed,meanAttachedSeconds){
    const {diameter}=config, {spread,shapeSource}=profile();
    const category=attached?2:settled>suspended?1:0;
    if(cultureUsesNih3t3Pilot(config)){
      showNih3t3Morphology(config,category,attached,meanAttachedSeconds);
      return;
    }
    const percent=Math.round(meanSpread*100);
    const fusion=attached?Math.round(100*muscleFusionProgress(config,config.ageSeconds+elapsed))/100:0;
    const key=[config.type,diameter,category,percent,fusion].join('|');
    if(key===morphologyKey) return;
    morphologyKey=key;
    const outline=fusion?cultureMyotubeOutline(profile(),fusion):spread;
    const scale=Math.min(2.4,108/(diameter*(outline?.x??1)),54/(diameter*(outline?.y??1)));
    const rounded=diameter+' µm rounded cell';
    const current=fusion
      ?'Elongated myotube illustration · '+Math.round(fusion*100)+'% of the assumed shape transition.'
      :attached&&spread
      ?percent+'% of modeled spreading toward its '+spread.label+'.'
      :spread?'Rounded cells before attachment.':'Rounded suspension cells retain their projected shape.';
    drawCulturePreview(by('cultureSeedShape'),diameter,spread,0,0,scale,'At seeding, '+rounded);
    drawCulturePreview(by('culturePlayheadShape'),diameter,outline,percent/100,category,scale,'At playhead. '+current,fusion>=.5&&percent>=70);
    by('cultureSeedShape').dataset.engine='illustrative';
    by('culturePlayheadShape').dataset.engine='illustrative';
    delete by('culturePlayheadShape').dataset.mcs;
    by('culturePilotInfo').hidden=true;
    by('cultureShapeNote').textContent=(attached&&!fusion
      ?'Mean for attached cells · '+current
      :current)+' Seed diameter '+diameter+' µm.';
    by('cultureShapeSource').href=shapeSource;
  }
  function show(config,elapsed,{counts,meanSpread,meanAttachedSeconds}){
    if(!config) return;
    const [suspended,settled,attached]=counts, total=suspended+settled+attached;
    by('cultureAgeReadout').textContent=formatCultureAge(config.ageSeconds+elapsed);
    by('cultureAttached').textContent=(100*attached/total).toFixed(attached===0||attached===total?0:1)+'%';
    by('cultureSettled').textContent=Math.round(100*(settled+attached)/total)+'%';
    const note=config.state==='suspended'?'Suspension culture can settle and remain mobile throughout replay.'
      :config.state==='age'?'Illustrative attachment after bottom contact with a '+(config.midpointSeconds/3600)+' h median.'
      :'Attachment starts at the selected fraction and stays fixed during replay.';
    const missingDepth=config.depthMm===null&&attached<total?' Enter fill per well to estimate settling.':'';
    by('cultureTimingNote').textContent=note+missingDepth;
    showMorphology(config,suspended,settled,attached,meanSpread,elapsed,meanAttachedSeconds);
  }
  return {refresh,config,show};
}

const archivedCfdRuns=reportPayload('cfdReplayData');
const archivedCircularPilot=archivedCfdRuns.find(run=>run.shape==='circular'&&run.frequency===60);
const archivedRectangularPilot=archivedCfdRuns.find(run=>run.shape==='rectangular'&&run.source==='Later recording');
const firstCircularLateralRoot=1.841183781;

function archivedWaveIndex(run,time){
  let low=0,high=run.frames.length-1;
  while(low<high){
    const middle=Math.ceil((low+high)/2);
    if(run.frames[middle][0]<=time+1e-8) low=middle;
    else high=middle-1;
  }
  return low;
}
function drawWaveTraces(canvas,traces,scale){
  const {width,height}=canvas.getBoundingClientRect();
  if(!width||!height) return;
  const ratio=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
  const ctx=canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.font='11px system-ui';
  ctx.fillStyle='#d8eced';
  if(!traces.length){
    ctx.fillText('Set the fill per well to calculate the liquid response.',12,height/2);
    return;
  }
  const divider=width/traces.length,top=24,bottom=height-25,mid=(top+bottom)/2;
  traces.forEach(({label,points,color},axis)=>{
    const left=axis*divider+11,right=left+divider-22;
    ctx.fillStyle='#d8eced';ctx.fillText(label,left,15);
    ctx.fillStyle='#b0c5ce';ctx.fillText('±'+scale.toFixed(scale>=.1?2:3)+' mm',left,height-8);
    ctx.save();
    ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
    ctx.setLineDash([3,4]);ctx.strokeStyle='#577585';
    ctx.beginPath();ctx.moveTo(left,mid);ctx.lineTo(right,mid);ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    points.forEach((value,i)=>{
      const x=left+(right-left)*i/(points.length-1);
      const y=mid-value/scale*(bottom-top)/2;
      if(i===0) ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    });
    ctx.strokeStyle=color;ctx.lineWidth=1.65;ctx.stroke();
    ctx.restore();
  });
}
function tintWaveSurface(ctx,halfWidth,halfHeight,{traces,scale}){
  for(const {points,direction} of traces){
    const gradient=direction==='radius'
      ?ctx.createRadialGradient(0,0,0,0,0,halfHeight)
      :direction==='x'
        ?ctx.createLinearGradient(-halfWidth,0,halfWidth,0)
        :ctx.createLinearGradient(0,-halfHeight,0,halfHeight);
    const stops=12;
    for(let i=0;i<=stops;i++){
      const position=i/stops;
      const height=points[Math.round(position*(points.length-1))]/scale;
      const alpha=Math.min(1,Math.abs(height))*.42;
      const color=height>0?'140,225,214':'6,18,36';
      gradient.addColorStop(position,'rgba('+color+','+alpha+')');
    }
    ctx.fillStyle=gradient;
    ctx.fillRect(-halfWidth,-halfHeight,halfWidth*2,halfHeight*2);
  }
}
function mountReplaySurface(frameState,showWellSurface,signal){
  const source=by('replaySurfaceSource'),pilotOption=source.querySelector('[value="pilot"]');
  const canvas=by('replaySurfacePreview'),note=by('replaySurfaceNote'),readout=by('replaySurfaceReadout');
  const controls=by('replayPilotControls'),scrub=by('replayPilotScrub'),play=by('replayPilotPlay');
  let run=null,lastKey='',animation=null,startedAt=0,startTime=0;
  function eligiblePilot({layout,fill,segment,recordingKey}){
    if(!layout) return null;
    if(layout.circular&&layout.rows*layout.columns===6&&fill===5&&segment==='seated') return archivedCircularPilot;
    const moving=segment==='moving'||segment==='moving-pattern';
    if(!layout.circular&&layout.rows*layout.columns===1&&fill===20&&moving&&recordingKey==='later') return archivedRectangularPilot;
    return null;
  }
  function pause(){
    if(animation!==null) cancelAnimationFrame(animation);
    animation=null;
    play.textContent='Play pilot at 0.1×';
  }
  function reset(){
    pause();
    scrub.value='0';
  }
  function mainTrace(frame){
    const {layout,segment,wallRise,culture}=frame;
    if(!wallRise){
      canvas.dataset.source='missing-fill';
      readout.textContent='';
      drawWaveTraces(canvas,[],1);
      return null;
    }
    const scale=segment==='seated'?.10:.50;
    const labels=['Plate X','Plate Y'],colors=['#f4c387','#8de4cf'];
    const traces=wallRise.map((height,axis)=>({
      label:labels[axis],color:colors[axis],direction:axis===0?'x':'y',
      points:Array.from({length:41},(_,i)=>{
        const q=i/20-1;
        return height*(layout.circular?firstCircularWaveShape(q):Math.sin(Math.PI*q/2));
      })
    }));
    const clipped=wallRise.some(height=>Math.abs(height)>scale);
    canvas.dataset.source='recorded';
    readout.textContent='Estimated signed wall rise · X '+wallRise[0].toFixed(3)+' mm · Y '+wallRise[1].toFixed(3)+' mm.'+
      (clipped?' The wave exceeds the plot scale.':'')+
      (culture?' Uses the selected medium.':' Uses a water-like liquid.');
    drawWaveTraces(canvas,traces,scale);
    return {traces,scale};
  }
  function pilotTrace(pilot,seconds){
    const circular=pilot.shape==='circular';
    const index=circular?Number(scrub.value):archivedWaveIndex(pilot,seconds-pilot.startSeconds);
    const [time,surface]=pilot.frames[index];
    scrub.setAttribute('aria-valuetext',time.toFixed(3)+' seconds');
    canvas.dataset.source=circular?'circular-pilot':'rectangular-pilot';
    readout.textContent=circular?'Independent pilot time '+time.toFixed(3)+' s · assumed 2 m/s² peak Z drive.'
      :'Recorded time '+seconds.toFixed(3)+' s · saved solver frame '+time.toFixed(3)+' s into the clip.';
    const label=circular?'Well center to wall · radial section':'Across well · Y section';
    const points=surface.map(level=>level-pilot.depthMm);
    const traces=[{label,points,color:'#8de4cf',direction:circular?'radius':'y'}];
    const scale=Math.max(.02,pilot.surfaceExcursionMm*1.12);
    drawWaveTraces(canvas,traces,scale);
    return {traces,scale};
  }
  function draw(){
    const frame=frameState();
    const matched=eligiblePilot(frame);
    const orientationMismatch=matched?.shape==='rectangular'&&frame.orientation!=='top';
    const available=orientationMismatch?null:matched;
    pilotOption.disabled=!available;
    if(!available) source.value='recorded';
    const selected=source.value==='pilot'?available:null;
    if(selected!==run){
      run=selected;
      reset();
      if(run?.shape==='circular') scrub.max=String(run.frames.length-1);
    }
    const circular=run?.shape==='circular';
    controls.hidden=!circular;
    const aligned=run?.shape==='rectangular'&&frame.time>=run.startSeconds-1e-6&&frame.time<=run.startSeconds+run.duration+1e-6;
    const key=[frame.segment,available?.shape,Boolean(run),aligned,Boolean(frame.wallRise),orientationMismatch].join('|');
    if(lastKey!==key){
      lastKey=key;
      const span=archivedRectangularPilot?archivedRectangularPilot.startSeconds+'–'+(archivedRectangularPilot.startSeconds+archivedRectangularPilot.duration)+' s':'';
      note.textContent=circular
        ?'OpenFOAM · 60 Hz Z-axis benchmark for one circular well at 5 mL. This water-like pilot has its own clock. Cell motion still follows the recording.'
        :aligned
          ?'OpenFOAM · 20 mL rectangular well, synchronized to the later recording’s saved Y-axis clip. Uses the archived water-like liquid.'
          :run
            ?'The recorded estimate is shown here. The OpenFOAM pilot covers '+span+' of the later recording.'
            :!frame.wallRise
              ?'The wave estimate needs a fill volume. You can enter it in the settings for a live-cell scenario.'
              :'Estimated from acceleration along plate X/Y. '+(frame.segment==='seated'
                ?'Vertical standing waves require a separate Z-axis run.':'The surface follows the replay slider.')+
                (available?' An OpenFOAM pilot is also available.'
                  :orientationMismatch?' The rectangular OpenFOAM pilot uses the +Y toward top alignment.':'');
    }
    const surface=circular||aligned?pilotTrace(run,frame.time):mainTrace(frame);
    showWellSurface(surface);
  }
  function advance(now){
    const time=startTime+(now-startedAt)*.1/1000;
    scrub.value=String(archivedWaveIndex(run,time));
    draw();
    if(time>=run.duration) pause();
    else animation=requestAnimationFrame(advance);
  }
  source.onchange=draw;
  scrub.oninput=()=>{pause();draw();};
  play.onclick=()=>{
    if(animation!==null){pause();return;}
    if(!run||run.shape!=='circular') return;
    if(scrub.value===scrub.max) scrub.value='0';
    startTime=run.frames[Number(scrub.value)][0];
    startedAt=performance.now();
    play.textContent='Pause pilot';
    animation=requestAnimationFrame(advance);
  };
  signal.addEventListener('abort',pause,{once:true});
  return {draw,reset,pause};
}
function firstCircularWaveShape(value){
  const k=firstCircularLateralRoot;
  function besselJ1(x){
    let term=x/2,sum=term;
    for(let i=1;i<=8;i++){
      term*=-x*x/(4*i*(i+1));
      sum+=term;
    }
    return sum;
  }
  return besselJ1(k*value)/besselJ1(k);
}

function mountReport(recordingKey, imported){
const lifecycle=new AbortController();
const recordings={
  original:{label:'Original test',description:'Three-axis vibration at the incubator hotel, with a frequency timeline and a comparison against the supplied labware model.'},
  later:{label:'Later recording',description:'A second vibration recording, with its own timeline, spectrum and comparison against the supplied labware model.'},
  imported:{label:'Imported recording',description:'Acceleration, spectrum, time ranges and labware screening calculated from the uploaded recording on this device.'},
  rotation:{label:'Rotation test',description:'Three-axis vibration during the rotation test, with apparent tilt estimates for blocks where acceleration is consistent with gravity.'}
};
const D=imported?imported.data:reportPayload('dataset-'+recordingKey);
const fs=D.fs||800;
const datetime=D.inputTime!=='elapsed';
const recordingDate=new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(D.start.slice(0,10)+'T00:00:00Z'));
const selector=by('recordingSelect');
if(importedRecording) selector.append(new Option('Imported: '+importedRecording.data.files[0],'imported'));
selector.value=recordingKey;
selector.onchange=()=>switchRecording(selector.value);
by('recordingHeading').textContent='IncV6 · '+recordings[recordingKey].label+(datetime?' · '+recordingDate:'');
by('recordingDescription').textContent=recordings[recordingKey].description;
by('recordingTitle').textContent=recordingKey==='original'?'Hotel vibration analysis':recordings[recordingKey].label+' vibration analysis';
if(!workspace) document.title=by('recordingTitle').textContent+' | IncV6';

const W=D.peaks, B=D.blocks, M=D.modes, S=D.spectrum;
let activeSpectrum=S, selectedSpectrumJob=null;
const fmt=(x,n=2)=>Number(x).toFixed(n);
const clock=s=>s.slice(11);
const shortClock=s=>clock(s).slice(0,8);
const elapsed=r=>r[0]/fs;
const cols=24;
let chosen=0, page=0, clickedBin=null, redrawId=null;
const plotInsets={left:61,right:15,top:10,bottom:34};
const chartIds=['heat','rms','spectrumPlot'];

function row(values){
  const tr=document.createElement('tr');
  values.forEach(value=>{
    const td=document.createElement('td');
    if(value instanceof Node) td.append(value);
    else td.textContent=value;
    tr.append(td);
  });
  return tr;
}
function rows(id, items){by(id).replaceChildren(...items);}
function button(title, fn){
  const b=document.createElement('button');
  b.className='link'; b.type='button'; b.textContent=title;
  b.addEventListener('click',fn);
  return b;
}
function nearest(s){
  let a=0,b=W.length-1;
  while(a<b){
    const k=Math.floor((a+b)/2);
    if(elapsed(W[k])<s) a=k+1; else b=k;
  }
  return a>0 && Math.abs(elapsed(W[a-1])-s)<=Math.abs(elapsed(W[a])-s)?a-1:a;
}
function pick(s,message='',jump=false){
  chosen=nearest(s); page=Math.floor(chosen/cols); renderSelection();
  const dist=Math.abs(parseRecordTime(W[chosen][1])-s);
  by('lookupStatus').textContent=message+(dist>4?' Closest full window shown. Its samples do not extend to this query time.':'');
  if(jump) by('timeline').scrollIntoView({block:'start'});
}
function renderSelection(){
  const r=W[chosen];
  const stats=[
    ['Window center',clock(r[1])],
    ['Combined dominant frequency',fmt(r[2],3)+' Hz'],
    ['Combined peak amplitude',fmt(r[3],4)+' m/s²'],
    ['Above local background',fmt(r[4],1)+' dB']
  ];
  by('current').replaceChildren(...stats.map(([label,val])=>{
    const box=document.createElement('div'), span=document.createElement('span'), strong=document.createElement('strong');
    box.className='tile'; span.textContent=label; strong.textContent=val; box.append(span,strong); return box;
  }));
  rows('axisNow',['X','Y','Z'].map((a,i)=>row([a,fmt(r[5+i],3),fmt(r[8+i],5)])));
  renderWindows();
  schedulePlots();
}
function renderWindows(){
  const start=page*cols,end=Math.min(start+cols,W.length);
  rows('windowRows',W.slice(start,end).map((r,i)=>{
    const tr=row([button(clock(r[1]),()=>pick(elapsed(r),'Selected window center.')),fmt(elapsed(r),3),fmt(r[2],3),fmt(r[3],5),fmt(r[4],1),...r.slice(5,8).map(x=>fmt(x,3))]);
    if(start+i===chosen) tr.className='selected';
    return tr;
  }));
  by('prev').disabled=page===0; by('next').disabled=end===W.length;
  by('pagination').textContent=(start+1).toLocaleString()+'–'+end.toLocaleString()+' of '+W.length.toLocaleString()+' windows';
}
function secondsOfDay(s){
  const parts=s.split(':').map(Number);
  return parts[0]*3600+parts[1]*60+parts[2];
}
by('lookup').addEventListener('submit',e=>{
  e.preventDefault();
  const v=by('time').value.trim();
  const sec=parseRecordTime(v);
  if(!Number.isFinite(sec)||sec< -1e-7||sec>D.duration+1e-7){
    by('lookupStatus').textContent='Enter a time from '+clock(D.start)+' through '+clock(D.end)+', or elapsed seconds from 0 to '+fmt(D.duration,6)+'.';return;
  }
  pick(sec,'Requested '+(v.includes(':')?v:fmt(sec,3)+' s elapsed')+'. Closest center is '+clock(W[nearest(sec)][1])+'.');
});
by('prev').onclick=()=>{page--;renderWindows();};
by('next').onclick=()=>{page++;renderWindows();};
function csv(filename, titles, records){
  const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
  const t=[titles,...records].map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
  const url=URL.createObjectURL(new Blob([t],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;a.download=filename.replace(/\.csv$/,"_"+recordingKey+".csv");document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
by('download').onclick=()=>csv('IncV6_timestamp_frequencies.csv',[
  'window_center_recorder_time','elapsed_s','window_start_recorder_time','window_last_sample_recorder_time','combined_peak_Hz','combined_peak_m_s2','local_prominence_dB','X_peak_Hz','Y_peak_Hz','Z_peak_Hz','X_peak_m_s2','Y_peak_m_s2','Z_peak_m_s2'
],W.map(r=>[r[1],elapsed(r),...r.slice(11,13),...r.slice(2,11)]));
by('modeDownload').onclick=()=>csv('IncV6_labware_comparison.csv',[
  'labware','mode','target_Hz','spacing_mm','force_limit_pN','model_threshold_m_s2','median_peak_m_s2','p95_peak_m_s2','max_peak_m_s2','above_threshold_pct','above_threshold_and_6dB_pct','max_window_center_recorder_time','max_window_prominence_dB'
],M);

function modes(){
  const list=M.filter(r=>r[0]===by('plate').value);
  const sort=by('order').value;
  if(sort==='match') list.sort((a,b)=>b[10]-a[10]);
  if(sort==='ratio') list.sort((a,b)=>b[7]/b[5]-a[7]/a[5]);
  by('modeCaption').textContent=list.length+' modes · '+by('plate').value;
  rows('modeRows',list.map(r=>row([
    r[1],fmt(r[2],1),fmt(r[3],2),fmt(r[4],5),fmt(r[5],6),...r.slice(6,9).map(x=>fmt(x,5)),fmt(r[9],2)+'%',fmt(r[10],2)+'%',
    button(clock(r[11]),()=>pick(parseRecordTime(r[11]),'Selected the maximum near this model frequency.',true))
  ])));
}
const plates=[...new Set(M.map(r=>r[0]))];
for(const plate of plates) by('plate').append(new Option(plate,plate));
by('plate').onchange=modes;by('order').onchange=modes;
const modeExamples=recordingKey==='original'
  ?[7,7,23,44].map((mode,i)=>M.find(r=>r[0]===plates[i]&&r[1]===mode))
  :plates.map(plate=>M.filter(r=>r[0]===plate).reduce((a,b)=>b[10]>a[10]?b:a));
if(recordingKey!=='original'){
  by('modelExamplesHeading').textContent='Most frequent threshold flags by labware';
  by('modelExamplesCaption').textContent='The mode with the highest share of windows above threshold and at least 6 dB above background for each geometry.';
  by('modelExamplesNote').textContent='Compare these screening results with the geometry used in the test. A prominent shelf or sensor frequency can flag a potential excitation without establishing how a loaded well responded.';
}
rows('examples',modeExamples.map(r=>row([r[0],r[1],fmt(r[2],1),fmt(r[3],2),fmt(r[5],6),fmt(r[7],5),fmt(r[10],2)+'%'])));
function prominentPeaks(spectrum=S){
  const candidates=[];
  const df=D.df||.125;
  const inner=Math.max(1,Math.ceil(.5/df));
  const outer=Math.max(inner,Math.floor(2/df));
  for(let i=outer;i<spectrum.length-outer;i++){
    const [frequency,level]=spectrum[i];
    if(level<=spectrum[i-1][1]||level<spectrum[i+1][1]) continue;
    const nearby=[];
    for(let delta=inner;delta<=outer;delta++) nearby.push(spectrum[i-delta][1],spectrum[i+delta][1]);
    const db=20*Math.log10(level/percentile(sortedNumbers(nearby),.5));
    if(db>=6) candidates.push([frequency,level,db]);
  }
  const selected=[];
  candidates.sort((a,b)=>b[1]-a[1]);
  for(const r of candidates){
    if(selected.every(p=>Math.abs(p[0]-r[0])>=1)) selected.push(r);
    if(selected.length===10) break;
  }
  return selected;
}
const visibleRanking=imported?D.ranking:recordingKey==='original'?D.ranking.filter(r=>r[2]>=6):prominentPeaks();
const frequencyLabel=f=>Number(f.toFixed(3)).toString();
const firstFrequencies=visibleRanking.slice(0,2).map(r=>frequencyLabel(r[0]));
if(recordingKey!=='original'){
  by('recordingPeaks').textContent=firstFrequencies.length?firstFrequencies.join(' & ')+' Hz':'No prominent peak';
  by('recordingShock').textContent=fmt(D.events[0][7])+' m/s²';
  by('recordingDuration').textContent=Math.floor(D.duration/60)+' min '+fmt(D.duration%60,1)+' s';
  by('recordingCoverage').textContent='Recorded time, about '+fmt(100*D.duration/14400,1)+'% of the model’s four-hour stabilization window';
  by('recordingToneTitle').textContent='Narrowband vibration';
  by('recordingActivityTitle').textContent='Vibration and shocks';
  const median=percentile(sortedNumbers(B.map(r=>r[6])),.5);
  const strongest=D.largestBin||D.ranking[0];
  by('recordingToneDetails').textContent=(firstFrequencies.length?'The strongest locally prominent peaks were '+firstFrequencies.join(' and ')+' Hz. ':'No spectral peaks passed the 6 dB prominence rule. ')+'The largest spectral bin by amplitude was '+frequencyLabel(strongest[0])+' Hz and stood '+fmt(strongest[2],1)+' dB above its nearby background. These are accelerometer frequencies. Source attribution requires synchronized motion data.';
  by('recordingActivityDetails').textContent='The highest one-second shock occurred at '+clock(D.events[0][8])+' recorder time. Median one-second combined vibration was '+fmt(median,3)+' m/s² RMS.';
  if(D.rotation) by('recordingActivityDetails').textContent+=' Sensor Y recorded 18 samples at the same positive maximum of 16.295 g, suggesting possible clipping near the nominal ±16 g range. Peak amplitudes may be affected.';
}
by('windowCaption').textContent=datetime?'Window centers on '+recordingDate+'. Times are recorded clock times.':'Window centers. Clock labels represent elapsed time since the first sample.';
if(imported){
  by('acquisitionDetails').textContent='Inferred sample rate '+Number(fs.toFixed(4))+' Hz. Timestamp steps '+D.stepMin+' to '+D.stepMax+' microseconds. The input unit was '+D.sourceUnits+'. Acceleration is shown in m/s'+String.fromCharCode(178)+'.';
  by('fftText').textContent='Per-axis means removed. '+D.length.toLocaleString('en-US')+' samples per Hann-windowed FFT, about 8 seconds per window. The display bin grid is '+Number(D.df.toFixed(6))+' Hz after zero padding; physical resolution is governed by the 8-second window. The supported frequency band is '+Number(S[0][0].toFixed(3))+' to '+Number(S.at(-1)[0].toFixed(3))+' Hz.';
  by('theoryLead').textContent=M.length+' of 131 modeled frequencies are in the usable range for this recording. Each target requires the nearest bin and both neighboring bins within the analyzed band.';
  by('spectrumCaption').textContent='Quadratic mean across windows of equivalent sinusoidal peak amplitude. Click the spectrum to inspect a bin.';
}
by('lastBlock').textContent=B.at(-1)[2];
if(D.rotation){
  by('rotationPanel').hidden=false;
  if(!workspace) by('rotationNav').hidden=false;
}
function niceUpper(value){
  if(value<=0) return 1;
  const unit=10**Math.floor(Math.log10(value));
  return [1,2,2.5,5,10].find(step=>step*unit>=value)*unit;
}
function amplitudeTicks(max){
  return Array.from({length:5},(_,i)=>[i*max/4,Number((i*max/4).toPrecision(3)).toString()]);
}
let rotationIndex=null;
function drawRotationPlot(timeTicks){
  if(!D.rotation) return;
  const records=D.rotation.blocks;
  const mode=by('rotationMode').value;
  const c=chart('rotationPlot');
  if(mode==='tilt'){
    axis(c,timeTicks,ticks([0,45,90,135,180]),'Elapsed time · apparent tilt in degrees',0,D.duration,0,180);
    for(let i=0;i<records.length;i++){
      const a=records[i][3];
      if(a===null) continue;
      c.ctx.fillStyle='#096855';
      c.ctx.fillRect(c.x+elapsed(B[i])/D.duration*c.w-1.5,c.y+c.h-a/180*c.h-1.5,3,3);
    }
  }else{
    const max=Math.max(1.2,...records.flatMap(r=>r.slice(0,3).map(Math.abs)));
    axis(c,timeTicks,ticks([-max,-max/2,0,max/2,max].map(v=>Number(v.toFixed(2)))),'Elapsed time · mean acceleration in g',0,D.duration,-max,max);
    ['#a45517','#0c735f','#166b9b'].forEach((color,i)=>path(c,records.map((r,j)=>[elapsed(B[j]),r[i]]),0,D.duration,-max,max,color));
  }
  if(rotationIndex!==null) cursor(c,elapsed(B[rotationIndex]),0,D.duration,'#96531c');
}
function initializeRotation(){
  if(!D.rotation) return;
  const R=D.rotation;
  const valid=R.blocks.flatMap((r,i)=>r[3]===null?[]:[[r[3],i]]);
  const largest=valid.reduce((a,b)=>b[0]>a[0]?b:a);
  const median=percentile(sortedNumbers(valid.map(r=>r[0])),.5);
  const rotationMetrics=[
    ['Blocks with apparent tilt',valid.length.toLocaleString('en-US')+' of '+R.blocks.length.toLocaleString('en-US')],
    ['Median apparent tilt',fmt(median,1)+'°'],
    ['Largest apparent tilt · '+clock(B[largest[1]][1]),fmt(largest[0],1)+'°'],
    ['Reference blocks',R.referenceCount+' near the end']
  ];
  by('rotationStats').replaceChildren(...rotationMetrics.map(([label,value])=>{
    const box=document.createElement('div'), name=document.createElement('span'), stat=document.createElement('strong');
    box.className='tile';name.textContent=label;stat.textContent=value;box.append(name,stat);return box;
  }));
  by('rotationReference').textContent='Reference is the median gravity vector for eligible blocks with starts from '+clock(R.refStart)+' to '+clock(R.refEnd)+'. Sensor X/Y/Z reference: '+R.reference.map(v=>fmt(v,3)).join(', ')+' g.';
  const updateCaption=()=>{
    by('rotationFigcaption').textContent=by('rotationMode').value==='tilt'
      ?'Each dot represents one eligible block. Click a time to see its acceleration and apparent tilt.'
      :'X is brown, Y is green, and Z is blue. Values include gravity and any sustained motion.';
    schedulePlots();
  };
  by('rotationMode').onchange=updateCaption;
  by('rotationPlot').addEventListener('click',e=>{
    const t=plotFraction(e)*D.duration;
    rotationIndex=Math.max(0,Math.min(B.length-1,Math.round(t)));
    const r=R.blocks[rotationIndex];
    const angle=r[3]===null?'Apparent tilt unavailable for this block':fmt(r[3],2)+'° apparent tilt';
    by('rotationRead').textContent=clock(B[rotationIndex][1])+' · X '+fmt(r[0],3)+' g · Y '+fmt(r[1],3)+' g · Z '+fmt(r[2],3)+' g · '+angle;
    schedulePlots();
  });
  by('rotationDownload').onclick=()=>csv('IncV6_tilt.csv',[
    'block_start_recorder_time','elapsed_s','sample_count','X_mean_g','Y_mean_g','Z_mean_g','apparent_tilt_deg','combined_vibration_RMS_m_s2'
  ],R.blocks.map((r,i)=>[B[i][1],elapsed(B[i]),B[i][2],...r.slice(0,3),r[3]??'',B[i][6]]));
  updateCaption();
}

function renderSpectrumPeaks(spectrum,ranking){
  const spectrumRows=ranking.map(r=>{
    const s=spectrum.reduce((a,b)=>Math.abs(b[0]-r[0])<Math.abs(a[0]-r[0])?b:a);
    return row([fmt(r[0],3),...s.slice(1).map(x=>fmt(x,5)),fmt(r[2],1)]);
  });
  rows('runPeaks',spectrumRows);
  if(!spectrumRows.length){
    const cell=document.createElement('td'),empty=document.createElement('tr');
    cell.colSpan=6;
    cell.textContent='No combined peaks reached 6 dB above their local background.';
    empty.append(cell);
    by('runPeaks').append(empty);
  }
}
rows('shockRows',D.events.map(r=>row([
  button(clock(r[8]),()=>pick(parseRecordTime(r[8]),'Selected near the shock at '+clock(r[8])+'.',true)),fmt(r[7]),fmt(r[6],3),...r.slice(3,6).map(x=>fmt(x,3))
])));
by('sampleCount').textContent=D.samples.toLocaleString('en-US');
by('recordStart').textContent=datetime?D.start:'0 seconds elapsed';
by('recordEnd').textContent=datetime?D.end:D.duration+' seconds elapsed';
by('heatLow').textContent=D.heat.low;
by('heatHigh').textContent=D.heat.high;
for(const name of [...D.files,D.notes]){
  const li=document.createElement('li');li.textContent=name;by('fileList').append(li);
}

const heatImage=document.createElement('canvas');
heatImage.width=D.heat.cols; heatImage.height=D.heat.rows;
const heatContext=heatImage.getContext('2d');
const pixels=heatContext.createImageData(D.heat.cols,D.heat.rows);
const heatData=atob(D.heat.encoded);
const shades=[[16,35,50],[23,104,118],[94,188,151],[241,212,117]];
const palette=Array.from({length:256},(_,i)=>{
  const k=Math.min(2,Math.floor(i*3/255)), t=i*3/255-k;
  return shades[k].map((v,j)=>Math.round(v+(shades[k+1][j]-v)*t));
});
for(let j=0;j<D.heat.rows;j++){
  for(let i=0;i<D.heat.cols;i++){
    const px=((D.heat.rows-1-j)*D.heat.cols+i)*4;
    const c=palette[heatData.charCodeAt(j*D.heat.cols+i)];
    pixels.data.set([...c,255],px);
  }
}
heatContext.putImageData(pixels,0,0);

function chart(id){
  const el=by(id), b=el.getBoundingClientRect();
  const ctx=el.getContext('2d'), dpr=Math.min(window.devicePixelRatio||1,2);
  el.width=Math.round(b.width*dpr);el.height=Math.round(b.height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.font='12px system-ui';ctx.lineWidth=1;
  return {ctx,x:plotInsets.left,y:plotInsets.top,w:b.width-plotInsets.left-plotInsets.right,h:b.height-plotInsets.top-plotInsets.bottom};
}
function axis(c,xt,yt,xlabel,xmin,xmax,ymin,ymax,dark=false){
  const {ctx,x,y,w,h}=c;
  ctx.strokeStyle=dark?'rgba(255,255,255,.19)':'#dbe5df';
  ctx.fillStyle='#3b535c';
  ctx.textBaseline='middle';
  ctx.textAlign='right';
  for(const [v,label] of yt){
    const py=y+h-(v-ymin)/(ymax-ymin)*h;
    ctx.beginPath();ctx.moveTo(x,py);ctx.lineTo(x+w,py);ctx.stroke();
    ctx.fillText(label,x-7,py);
  }
  ctx.textAlign='center';
  for(const [v,label] of xt){
    const px=x+(v-xmin)/(xmax-xmin)*w;
    ctx.beginPath();ctx.moveTo(px,y+h);ctx.lineTo(px,y+h+4);ctx.stroke();
    ctx.fillText(label,px,y+h+13);
  }
  ctx.fillText(xlabel,x+w/2,y+h+29);
}
function path(c, values, xmin,xmax,ymin,ymax,color){
  const {ctx,x,y,w,h}=c;
  ctx.strokeStyle=color;ctx.lineWidth=1.3;ctx.beginPath();
  values.forEach(([sx,sy],i)=>{
    const px=x+(sx-xmin)/(xmax-xmin)*w, py=y+h-(sy-ymin)/(ymax-ymin)*h;
    if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py);
  });
  ctx.stroke();
}
function cursor(c,t,min,max,color){
  const {ctx,x,y,w,h}=c;
  const px=x+(t-min)/(max-min)*w;
  ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(px,y);ctx.lineTo(px,y+h);ctx.stroke();
}
function ticks(values,suffix=''){return values.map(x=>[x,x+suffix]);}
function drawPlots(){
  if(workspace&&workspace.view!=='data-analysis'){
    if(workspace.view==='cell-vibration-simulation') drawReplay();
    return;
  }
  const minuteStep=D.duration>2100?(window.innerWidth<550?900:600):D.duration>900?(window.innerWidth<550?480:300):(window.innerWidth<550?180:120);
  const timeTicks=D.duration<120
    ?Array.from({length:5},(_,i)=>[D.duration*i/4,Math.round(D.duration*i/4)+'s'])
    :Array.from({length:Math.floor(D.duration/minuteStep)+1},(_,i)=>[i*minuteStep,(i*minuteStep/60)+'m']);
  const h=chart('heat');
  h.ctx.fillStyle='#102332';h.ctx.fillRect(h.x,h.y,h.w,h.h);
  const first=elapsed(W[0]),last=elapsed(W.at(-1));
  h.ctx.drawImage(heatImage,h.x+(first-.5)/D.duration*h.w,h.y,(last-first+1)/D.duration*h.w,h.h);
  axis(h,timeTicks,ticks(imported?Array.from({length:5},(_,i)=>Number((1+(D.heat.maxFrequency-1)*i/4).toFixed(1))):[1,50,100,150,200,250,300]),'Elapsed time · frequency in Hz',0,D.duration,D.heat.minFrequency||.9375,D.heat.maxFrequency||300.9375,true);
  cursor(h,elapsed(W[chosen]),0,D.duration,'#fff');
  const r=chart('rms'), bins=Math.max(1,Math.floor(r.w));
  const maxima=Array.from({length:bins},(_,i)=>[D.duration*i/(bins-1||1),0]);
  for(const b of B){
    const k=Math.min(bins-1,Math.floor(elapsed(b)/D.duration*bins));
    maxima[k][1]=Math.max(maxima[k][1],b[6]);
  }
  const rmsTop=niceUpper(Math.max(...B.map(b=>b[6])));
  axis(r,timeTicks,amplitudeTicks(rmsTop),'Elapsed time · combined RMS in m/s²',0,D.duration,0,rmsTop);
  path(r,maxima,0,D.duration,0,rmsTop,'#087a63');
  cursor(r,elapsed(W[chosen]),0,D.duration,'#a45517');
  if(activeSpectrum){
    const s=chart('spectrumPlot'), col=Number(by('axis').value);
    const max=niceUpper(Math.max(...activeSpectrum.map(row=>row[col])));
    const low=activeSpectrum[0][0], high=activeSpectrum.at(-1)[0];
    const scaleTicks=imported?Array.from({length:5},(_,i)=>{
      const val=low+(high-low)*i/4;return [val,Number(val.toFixed(2)).toString()];
    }):ticks(window.innerWidth<550?[1,100,200,300,395]:[1,50,100,150,200,250,300,350,395]);
    axis(s,scaleTicks,amplitudeTicks(max),'Frequency (Hz) / amplitude in m/s'+String.fromCharCode(178)+' peak',low,high,0,max);
    path(s,activeSpectrum.map(row=>[row[0],row[col]]),low,high,0,max,'#087a63');
    if(clickedBin!==null) cursor(s,activeSpectrum[clickedBin][0],low,high,'#a45517');
  }
  drawRangePlots();
  drawRotationPlot(timeTicks);
  if(!workspace) drawReplay();
}
function schedulePlots(){
  if(redrawId!==null) cancelAnimationFrame(redrawId);
  redrawId=requestAnimationFrame(()=>{redrawId=null;drawPlots();});
}
function plotFraction(e){
  const width=e.currentTarget.getBoundingClientRect().width;
  return Math.max(0,Math.min(1,(e.offsetX-plotInsets.left)/(width-plotInsets.left-plotInsets.right)));
}
for(const id of chartIds.slice(0,2)) by(id).addEventListener('click',e=>{
  const s=plotFraction(e)*D.duration;
  pick(s,'Selected near '+fmt(s,1)+' s elapsed.');
});
function spectrumReadout(){
  if(clickedBin===null||!activeSpectrum) return;
  const s=activeSpectrum[clickedBin], name=by('axis').selectedOptions[0].textContent;
  by('spectrumRead').textContent=name+' · '+fmt(s[0],3)+' Hz · '+fmt(s[Number(by('axis').value)],6)+' m/s² peak';
  const slider=by('workspaceSpectrumBin');
  if(slider){
    slider.value=clickedBin;
    slider.setAttribute('aria-valuetext',by('spectrumRead').textContent);
  }
}
by('spectrumPlot').addEventListener('click',e=>{
  if(!activeSpectrum) return;
  clickedBin=Math.round(plotFraction(e)*(activeSpectrum.length-1));
  spectrumReadout();schedulePlots();
});
by('axis').onchange=()=>{spectrumReadout();schedulePlots();};
by('workspaceSpectrumBin')?.addEventListener('input',event=>{
  if(!activeSpectrum) return;
  clickedBin=Number(event.currentTarget.value);
  spectrumReadout();
  schedulePlots();
});
if(workspace){
  const plotKeyboard=(event,index,length,select)=>{
    const keys={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:length-1};
    if(!Object.hasOwn(keys,event.key)||!length) return;
    event.preventDefault();
    select(Math.min(length-1,Math.max(0,keys[event.key])));
  };
  for(const id of ['heat','rms']) by(id).addEventListener('keydown',event=>{
    plotKeyboard(event,chosen,W.length,index=>pick(elapsed(W[index]),'Selected window center.'));
  });
  for(const id of ['rangeTrend','rangeRms']) by(id).addEventListener('keydown',event=>{
    plotKeyboard(event,(rangeCursor??rangeLo)-rangeLo,rangeHi-rangeLo,index=>selectRangeCursor(rangeLo+index));
  });
}
window.addEventListener('resize',schedulePlots,{signal:lifecycle.signal});
modes();
pick(Math.min(600,Math.floor(D.duration/2)),'Showing a window near the middle of the recording.');
const rangeTimes=W.map(r=>parseRecordTime(r[1]));
const rangeFlags=atob(D.rangeModes.flags);
const rangeBytes=Uint8Array.from(atob(D.rangeModes.amplitude),v=>v.charCodeAt(0));
const rangeAmplitude=new DataView(rangeBytes.buffer);
let rangeLo=0,rangeHi=W.length,rangeCursor=null,rangeModeRecords=[];

function parseRecordTime(value){
  const input=value.trim().replaceAll('/','-');
  const m=input.match(/^(?:(\d{4}-\d{2}-\d{2})[ T])?((?:[01]?\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?)Z?$/);
  if(m){
    const day=m[1]?(Date.parse(m[1]+'T00:00:00Z')-Date.parse(D.start.slice(0,10)+'T00:00:00Z'))/1000:0;
    return Math.round((day+secondsOfDay(m[2])-secondsOfDay(clock(D.start)))*1e6)/1e6;
  }
  return /^\d+(?:\.\d+)?$/.test(input)?Number(input):NaN;
}
function rangeBound(value,upper){
  let low=0, high=rangeTimes.length;
  while(low<high){
    const mid=Math.floor((low+high)/2);
    if(rangeTimes[mid]<value || (upper && rangeTimes[mid]===value)) low=mid+1;
    else high=mid;
  }
  return low;
}
function percentile(sorted,p){
  const pos=(sorted.length-1)*p, lo=Math.floor(pos), hi=Math.ceil(pos);
  return sorted[lo]+(sorted[hi]-sorted[lo])*(pos-lo);
}
function sortedNumbers(values){return values.sort((a,b)=>a-b);}
function summaryTiles(values){
  by('rangeStats').replaceChildren(...values.map(([name,value])=>{
    const tile=document.createElement('div'),label=document.createElement('span'),number=document.createElement('strong');
    tile.className='tile'; label.textContent=name; number.textContent=value;
    tile.append(label,number); return tile;
  }));
}
function stopSelectedSpectrum(){
  if(!selectedSpectrumJob) return;
  selectedSpectrumJob.worker.terminate();
  URL.revokeObjectURL(selectedSpectrumJob.url);
  selectedSpectrumJob=null;
}
function setSpectrum(spectrum,status,ranking){
  activeSpectrum=spectrum;
  clickedBin=null;
  by('spectrumRead').textContent='';
  by('spectrumRangeStatus').textContent=status;
  by('spectrumFigure').hidden=!spectrum;
  by('spectrumPeakTable').hidden=!spectrum;
  by('axis').disabled=!spectrum;
  const slider=by('workspaceSpectrumBin');
  if(slider){
    by('workspaceSpectrumInspect').hidden=!spectrum;
    slider.max=String((spectrum?.length??1)-1);
    slider.value='0';
    slider.removeAttribute('aria-valuetext');
  }
  if(spectrum) renderSpectrumPeaks(spectrum,ranking);
  schedulePlots();
}
function updateSelectedSpectrum(){
  stopSelectedSpectrum();
  const count=rangeHi-rangeLo;
  const full=rangeLo===0&&rangeHi===W.length;
  by('spectrumHeading').textContent=full?'Run-average spectrum':'Selected-range average spectrum';
  if(!count){
    setSpectrum(null,'No FFT window centers fall inside this range.');
    return;
  }
  const label=count.toLocaleString('en-US')+(count===1?' FFT window':' FFT windows')+
    ' · centers '+clock(W[rangeLo][1])+' to '+clock(W[rangeHi-1][1]);
  if(full){
    setSpectrum(S,label,visibleRanking);
    return;
  }
  const {raw,error}=replayState;
  const unavailable='The spectrum could not be calculated for this range.';
  if(error){
    setSpectrum(null,unavailable);
    return;
  }
  setSpectrum(null,'Calculating the average for '+label+'…');
  if(!raw){
    ensureReplayRaw();
    return;
  }

  let url;
  try{
    const length=D.length||Math.round(8*fs),df=D.df||.125;
    const size=Math.round(fs/df);
    const firstBin=Math.round(S[0][0]/df),lastBin=Math.round(S.at(-1)[0]/df);
    const first=W[rangeLo][0]-Math.floor(length/2);
    const end=W[rangeHi-1][0]-Math.floor(length/2)+length;
    const starts=W.slice(rangeLo,rangeHi).map(window=>window[0]-W[rangeLo][0]);
    // Transfer copies so replay keeps access to the original acceleration.
    const subset=raw.channels
      ?{channels:raw.channels.map(axis=>axis.slice(first,end))}
      :{axes:raw.axes.map(({codes,levels})=>({codes:codes.slice(first,end),levels}))};
    const samples=subset.channels||subset.axes.map(axis=>axis.codes);
    url=URL.createObjectURL(new Blob([by('csvAnalyzer').textContent],{type:'text/javascript'}));
    const worker=new Worker(url);
    const job={worker,url};
    selectedSpectrumJob=job;
    const fail=()=>{
      if(selectedSpectrumJob!==job) return;
      stopSelectedSpectrum();
      setSpectrum(null,unavailable);
    };
    worker.onerror=fail;
    worker.onmessageerror=fail;
    worker.onmessage=({data})=>{
      if(selectedSpectrumJob!==job) return;
      if(!data.spectrum){fail();return;}
      stopSelectedSpectrum();
      setSpectrum(data.spectrum,label,prominentPeaks(data.spectrum));
    };
    worker.postMessage({rangeSpectrum:{raw:subset,starts,length,size,df,firstBin,lastBin}},samples.map(axis=>axis.buffer));
  }catch(error){
    if(selectedSpectrumJob) stopSelectedSpectrum();
    else if(url) URL.revokeObjectURL(url);
    setSpectrum(null,unavailable);
  }
}
function showRange(start,end){
  rangeLo=rangeBound(start,false);rangeHi=rangeBound(end,true);rangeCursor=null;
  updateSelectedSpectrum();
  const count=rangeHi-rangeLo;
  by('rangeContent').hidden=!count;
  by('rangeTheory').hidden=!count;
  by('rangeDownload').disabled=!count;
  by('rangeCoverage').textContent='';
  by('rangeTrendRead').textContent='';
  by('rangeInspect').hidden=true;
  if(!count){
    by('rangeStatus').textContent='No window centers fall inside this range.';
    summaryTiles([]);
    replayRangeChanged(start,end);
    return;
  }
  const first=W[rangeLo], last=W[rangeHi-1];
  by('rangeStatus').textContent=count.toLocaleString('en-US')+(count===1?' window':' windows')+' · centers '+clock(first[1])+' to '+clock(last[1]);
  by('rangeCoverage').textContent='Included source samples span '+clock(first[11])+' to '+clock(last[12])+' on the recorder clock.';
  const motion=D.windowMotion.slice(rangeLo,rangeHi);
  const amplitudes=sortedNumbers(W.slice(rangeLo,rangeHi).map(r=>r[3]));
  const rms=sortedNumbers(motion.map(a=>a[3]));
  const shock=motion.reduce((a,b)=>b[4]>a[4]?b:a);
  summaryTiles([
    ['Median dominant-bin amplitude',fmt(percentile(amplitudes,.5),4)+' m/s²'],
    ['Median combined RMS',fmt(percentile(rms,.5),4)+' m/s²'],
    ['P95 combined RMS',fmt(percentile(rms,.95),4)+' m/s²'],
    ['Max sample peak · '+clock(shock[5]),fmt(shock[4],3)+' m/s²']
  ]);
  rows('rangeAxisRows',['Sensor X','Sensor Y','Sensor Z','Combined'].map((label,i)=>{
    const values=sortedNumbers(motion.map(a=>a[i]));
    return row([label,fmt(percentile(values,.5),4),fmt(percentile(values,.95),4),fmt(values.at(-1),4)]);
  }));
  renderRangeFrequencies();
  renderRangeModes();
  replayRangeChanged(start,end);
  schedulePlots();
}
function renderRangeFrequencies(){
  const series=Number(by('rangeSeries').value), bins=new Map();
  for(let i=rangeLo;i<rangeHi;i++){
    const f=W[i][series];bins.set(f,(bins.get(f)||0)+1);
  }
  const ranked=[...bins].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,8);
  rows('rangeFreqRows',ranked.map(([f,n])=>row([fmt(f,3),n,fmt(100*n/(rangeHi-rangeLo),1)+'%'])));
}
function renderRangeModes(){
  const plate=by('rangePlate').value,count=rangeHi-rangeLo,order=by('rangeModeSort').value;
  rangeModeRecords=[];
  M.forEach((m,j)=>{
    if(m[0]!==plate) return;
    const values=[];
    let above=0,prominent=0;
    for(let i=rangeLo;i<rangeHi;i++){
      const k=i*M.length+j;
      values.push(rangeAmplitude.getFloat32(k*4,true));
      const flags=rangeFlags.charCodeAt(k);
      above+=flags&1;
      prominent+=flags===3?1:0;
    }
    sortedNumbers(values);
    rangeModeRecords.push([m[0],m[1],m[2],m[3],m[4],m[5],percentile(values,.5),percentile(values,.95),values.at(-1),100*above/count,100*prominent/count]);
  });
  if(order==='share') rangeModeRecords.sort((a,b)=>b[10]-a[10]||a[2]-b[2]);
  if(order==='ratio') rangeModeRecords.sort((a,b)=>b[7]/b[5]-a[7]/a[5]||a[2]-b[2]);
  by('rangeModeCaption').textContent=rangeModeRecords.length+' modes · '+count.toLocaleString('en-US')+' selected '+(count===1?'window':'windows');
  rows('rangeModeRows',rangeModeRecords.map(r=>row([r[1],fmt(r[2],1),fmt(r[5],6),...r.slice(6,9).map(x=>fmt(x,5)),fmt(r[9],2)+'%',fmt(r[10],2)+'%'])));
}
function rangePreset(start,end){
  by('rangeStart').value=start;by('rangeEnd').value=end;
  by('rangeForm').requestSubmit();
}
by('rangeForm').addEventListener('submit',e=>{
  e.preventDefault();
  const start=parseRecordTime(by('rangeStart').value),end=parseRecordTime(by('rangeEnd').value);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>D.duration){
    by('rangeStatus').textContent='Enter two times within the recording, from '+clock(D.start)+' to '+clock(D.end)+', or elapsed seconds from 0 to '+D.duration+'.';
    return;
  }
  if(start>end){
    by('rangeStatus').textContent='The start time must be before or equal to the end time.';
    return;
  }
  showRange(start,end);
});
by('rangeFirst').onclick=()=>rangePreset('0',String(Math.min(300,D.duration)));
by('rangeReset').onclick=()=>{
  const clockOnly=workspace&&D.start.slice(0,10)===D.end.slice(0,10);
  rangePreset(datetime?(clockOnly?clock(D.start):D.start):'0',datetime?(clockOnly?clock(D.end):D.end):String(D.duration));
};
by('rangeSeries').onchange=()=>{
  renderRangeFrequencies();renderRangeCursor();schedulePlots();
};
for(const plate of plates) by('rangePlate').append(new Option(plate,plate));
by('rangePlate').onchange=renderRangeModes;
by('rangeModeSort').onchange=renderRangeModes;
by('rangeDownload').onclick=()=>csv('IncV6_selected_windows.csv',[
  'window_center_recorder_time','elapsed_s','window_start_recorder_time','window_last_sample_recorder_time',
  'combined_peak_Hz','combined_peak_m_s2','local_prominence_dB','X_peak_Hz','Y_peak_Hz','Z_peak_Hz',
  'X_spectral_peak_m_s2','Y_spectral_peak_m_s2','Z_spectral_peak_m_s2',
  'X_RMS_m_s2','Y_RMS_m_s2','Z_RMS_m_s2','combined_RMS_m_s2','combined_sample_peak_m_s2','sample_peak_recorder_time'
],W.slice(rangeLo,rangeHi).map((r,i)=>[r[1],rangeTimes[rangeLo+i],...r.slice(11,13),...r.slice(2,11),...D.windowMotion[rangeLo+i]]));
by('rangeModeDownload').onclick=()=>csv('IncV6_selected_range_labware.csv',[
  'first_window_center','last_window_center','window_count','labware','mode','target_Hz','spacing_mm','force_limit_pN','model_threshold_m_s2',
  'median_peak_m_s2','p95_peak_m_s2','max_peak_m_s2','above_threshold_pct','above_threshold_and_6dB_pct'
],rangeModeRecords.map(r=>[W[rangeLo][1],W[rangeHi-1][1],rangeHi-rangeLo,...r.map((x,i)=>i>=6?fmt(x,i<9?6:2):x)]));
function rangeChartLimits(){
  const start=rangeTimes[rangeLo],last=rangeTimes[rangeHi-1];
  return [start===last?start-.5:start,last===start?last+.5:last,start,last];
}
function drawRangePlots(){
  if(rangeLo===rangeHi) return;
  const [left,right,start,last]=rangeChartLimits();
  const intervals=window.innerWidth<550?3:5;
  const labels=start===last?[[start,'0']]:Array.from({length:intervals+1},(_,i)=>{
    const since=(last-start)*i/intervals;
    return [start+since,fmt(since,since%1===0?0:1)];
  });
  const f=chart('rangeTrend'), series=Number(by('rangeSeries').value);
  axis(f,labels,ticks(imported?Array.from({length:5},(_,i)=>Number((fs*i/8).toFixed(2))):[0,100,200,300,400]),'Seconds since first selected center · frequency in Hz',left,right,0,fs/2);
  f.ctx.fillStyle='rgba(9,104,85,.72)';
  const yMin=f.y, yMax=f.y+f.h;
  const xMin=f.x, xMax=f.x+f.w;
  for(let i=rangeLo;i<rangeHi;i++){
    const x=xMin+(rangeTimes[i]-left)/(right-left)*(xMax-xMin);
    const y=yMax-W[i][series]/(fs/2)*(yMax-yMin);
    f.ctx.fillRect(x-1.5,y-1.5,3,3);
  }
  const r=chart('rangeRms');
  const rms=D.windowMotion.slice(rangeLo,rangeHi).map((a,i)=>[rangeTimes[rangeLo+i],a[3]]);
  const max=Math.max(.001,...rms.map(a=>a[1]));
  const step=10**Math.floor(Math.log10(max))/2;
  const upper=Math.ceil(max/step)*step;
  const yt=Array.from({length:5},(_,i)=>[upper*i/4,fmt(upper*i/4,upper>=1?2:3)]);
  axis(r,labels,yt,'Seconds since first selected center · RMS in m/s²',left,right,0,upper);
  path(r,rms,left,right,0,upper,'#087a63');
  if(rms.length===1){
    r.ctx.fillStyle='#087a63';r.ctx.beginPath();
    r.ctx.arc(r.x+r.w/2,r.y+r.h-(rms[0][1]/upper)*r.h,3,0,2*Math.PI);r.ctx.fill();
  }
  if(rangeCursor!==null){
    cursor(f,rangeTimes[rangeCursor],left,right,'#a45517');
    cursor(r,rangeTimes[rangeCursor],left,right,'#a45517');
  }
}
function renderRangeCursor(){
  if(rangeCursor===null) return;
  const w=W[rangeCursor],rms=D.windowMotion[rangeCursor][3],series=Number(by('rangeSeries').value);
  by('rangeTrendRead').textContent=clock(w[1])+' · '+fmt(w[series],3)+' Hz · '+fmt(rms,4)+' m/s² combined RMS';
  by('rangeInspect').hidden=false;
}
function selectRangeCursor(index){
  rangeCursor=index;
  renderRangeCursor();
  schedulePlots();
}
for(const id of ['rangeTrend','rangeRms']) by(id).addEventListener('click',e=>{
  const [left,right]=rangeChartLimits();
  const t=left+plotFraction(e)*(right-left);
  selectRangeCursor(Math.max(rangeLo,Math.min(rangeHi-1,nearest(t))));
});
by('rangeInspect').onclick=()=>{
  if(rangeCursor!==null) pick(elapsed(W[rangeCursor]),'Selected from the range chart.',true);
};
const replayRate=fs;
const replayStep=1/replayRate;
const replayScrub=by('replayScrub');
const replayPlate=by('replayLabware');
const replaySegment=by('replaySegment');
const replayRectPattern=by('replayRectPattern');
const replaySeatedReference=by('replaySeatedReference');
const replayThresholdBasis=by('replayThresholdBasis');
const replayTarget=by('replayTarget');
// Signed, one-based sensor axes for plate +X (right) and +Y (top).
const replayMounts={top:[1,2],right:[2,-1],bottom:[-1,-2],left:[-2,1]};
let replayOrientation=imported
  ?imported.replayOrientation??null
  :exampleReplayOrientations.get(recordingKey)??'top';
const replayBeadGrade={minimumMicrons:45,maximumMicrons:53,densityKgPerM3:1000};
const replayBeadMidpoint=(replayBeadGrade.minimumMicrons+replayBeadGrade.maximumMicrons)/2;
const replayBeadMass=Math.PI/6*replayBeadGrade.densityKgPerM3*(replayBeadMidpoint*1e-6)**3;
const replayState={
  raw:null, loading:true, error:null, first:0,last:-1,sample:0, animation:null,
  motion:null, origin:-1, preparedEnd:-1, checkpoints:null, preparation:null,culture:null,cultureKey:'',
  plateRaw:null, preparedOrientation:null,
  frameAt:0, fromSample:0, screenWindow:null, pattern:null
};
const cultureReplay=mountCultureControls(()=>replayPlateLayouts[replayPlate.value],refreshReplayScenario);
function updateReplayOrientation(){
  const status=by('replayOrientationStatus');
  if(!replayOrientation){
    status.textContent='Choose a placement to enable replay for this recording.';
    return;
  }
  const [x,y]=replayMounts[replayOrientation].map(axis=>(axis<0?'−':'+')+'XY'[Math.abs(axis)-1]);
  const assumed=!imported&&!exampleReplayOrientations.has(recordingKey)?'Example alignment assumed. ':'';
  status.textContent=assumed+'Plate X = sensor '+x+' · Plate Y = sensor '+y+' · Plate Z = sensor +Z.';
}
function plateAcceleration(raw,orientation){
  const axes=[...replayMounts[orientation],3];
  const indices=axes.map(axis=>Math.abs(axis)-1);
  const signs=axes.map(Math.sign);
  return {
    channels:raw.channels&&indices.map(i=>raw.channels[i]),
    axes:raw.axes&&indices.map(i=>raw.axes[i]),
    baseline:indices.map((i,j)=>signs[j]*raw.baseline[i]),
    signs
  };
}
function replayAccelerationAt(raw,channel,index){
  const sign=raw.signs?.[channel]??1;
  if(raw.channels) return sign*raw.channels[channel][index];
  const {codes,levels}=raw.axes[channel];
  return sign*levels[codes[index]]/1e6;
}
function refreshReplayScenario(){
  pauseReplay();
  selectReplayMotion();
  if(replayState.motion) seekReplay(replayState.sample);
}
function createReplayMotion(raw,rate,origin,culture=null){
  const count=245;
  const coordinates=count*2;
  const width=5+2*coordinates;
  const stride=Math.max(1,Math.round(rate/40));
  const dt=1/rate;
  const dragTime=culture?.viscosity ? .08*Math.max(.25,Math.min(2,1/culture.viscosity)) : .08;
  const decay=Math.exp(-dt/dragTime);
  const response=1-decay;
  // Visual scale in fractions of a well's half-span per modeled meter.
  const scale=culture?.seated ? .013 : .065;
  const rectStart=new Float64Array(coordinates),circleStart=new Float64Array(coordinates);
  const mobility=new Float64Array(count);
  const radius=.95;
  const bottomAt=culture?new Float64Array(count):null;
  const anchorAt=culture?new Float64Array(count):null;
  const spreadOffset=culture&&culture.state!=='age'?culture.ageSeconds:0;
  if(culture){
    const settlingMmPerSecond=1000*9.80665*(culture.cellDensity-culture.density)*(culture.diameter*1e-6)**2/(18*culture.viscosity*1e-3);
    for(let i=0;i<count;i++){
      const heightFraction=((i+1)*.38196601125)%1;
      const contact=culture.depthMm!==null&&settlingMmPerSecond>0
        ?heightFraction*culture.depthMm/settlingMmPerSecond:Infinity;
      bottomAt[i]=contact-culture.ageSeconds;
      const quantile=((i+1)*.41421356237)%1;
      if(culture.state==='age'){
        const wait=-culture.midpointSeconds*Math.log2(1-quantile);
        anchorAt[i]=contact+wait-culture.ageSeconds;
      }else{
        const initiallyAnchored=culture.state==='attached'||(culture.state==='mixed'&&quantile<culture.fixedFraction);
        anchorAt[i]=initiallyAnchored?0:Infinity;
      }
    }
  }
  let seed=0x6f53a9cb;
  function nextUniform(){
    seed^=seed<<13;
    seed^=seed>>>17;
    seed^=seed<<5;
    return (seed>>>0)/4294967296;
  }
  for(let i=0;i<count;i++){
    const n=i+1,u=(n*.754877666)%1,v=(n*.569840296)%1;
    rectStart[i*2]=.91*(2*u-1);rectStart[i*2+1]=.91*(2*v-1);
    mobility[i]=.6+(n*.315099)%1*.4;

    // Choose the candidate with the most room from existing beads.
    // Area-uniform draws and a fixed seed keep the layout dispersed and resettable.
    let bestDistance=-1;
    for(let candidate=0;candidate<24;candidate++){
      const angle=2*Math.PI*nextUniform(), r=radius*Math.sqrt(nextUniform());
      const x=r*Math.cos(angle), y=r*Math.sin(angle);
      let nearest=Infinity;
      for(let j=0;j<i&&nearest>bestDistance;j++){
        const dx=x-circleStart[j*2],dy=y-circleStart[j*2+1];
        nearest=Math.min(nearest,dx*dx+dy*dy);
      }
      if(nearest>bestDistance){
        bestDistance=nearest;
        circleStart[i*2]=x;circleStart[i*2+1]=y;
      }
    }
  }
  const rect=rectStart.slice(),circle=circleStart.slice();
  const velocity=new Float64Array(3),pending=new Float64Array(2);
  const projected=new Float64Array(2);
  let index=origin;
  function project(x,y,circular){
    if(circular){
      const radiusSquared=x*x+y*y;
      const ratio=radiusSquared>.96**2?.96/Math.sqrt(radiusSquared):1;
      projected[0]=x*ratio;projected[1]=y*ratio;
    }else{
      y=Math.max(-.96,Math.min(.96,y));
      const excess=Math.max(0,Math.abs(y)-.82);
      const limit=.82+Math.sqrt(Math.max(0,.14*.14-excess*excess));
      projected[0]=Math.max(-limit,Math.min(limit,x));projected[1]=y;
    }
  }
  function movingShare(i,from,to){
    if(!culture||anchorAt[i]>=to) return 1;
    if(anchorAt[i]<=from) return 0;
    return (anchorAt[i]-from)/(to-from);
  }
  function category(i,time){
    return anchorAt[i]<=time?2:bottomAt[i]<=time?1:0;
  }
  function attachmentAge(i,time){
    return time+spreadOffset-anchorAt[i];
  }
  function spreadAt(attachedSeconds){
    if(!culture.spreadHalfSeconds) return 0;
    return 1-2**(-attachedSeconds/culture.spreadHalfSeconds);
  }
  function translate(positions,circular){
    const to=(index-origin)/rate,from=(index-origin-stride)/rate;
    for(let i=0;i<count;i++){
      const j=i*2,g=mobility[i]*movingShare(i,from,to);
      project(positions[j]+pending[0]*g,positions[j+1]+pending[1]*g,circular);
      positions[j]=projected[0];positions[j+1]=projected[1];
    }
  }
  function advance(target){
    while(index<target){
      for(let channel=0;channel<3;channel++){
        const force=raw.baseline[channel]-replayAccelerationAt(raw,channel,index);
        const steady=force*dragTime;
        const previous=velocity[channel];
        velocity[channel]=steady+(previous-steady)*decay;
        if(channel<2){
          const displacement=steady*dt+(previous-steady)*dragTime*response;
          pending[channel]+=displacement*scale*(channel===0?1:-1);
        }
      }
      index++;
      // Apply the wall constraint on a fixed sample grid, independent of the display frame rate.
      if((index-origin)%stride===0){
        translate(rect,false);translate(circle,true);
        pending.fill(0);
      }
    }
  }
  function save(checkpoints,slot){
    const offset=slot*width;
    checkpoints.set(velocity,offset);
    checkpoints.set(pending,offset+3);
    checkpoints.set(rect,offset+5);
    checkpoints.set(circle,offset+5+coordinates);
  }
  function restore(checkpoints,slot,sampleIndex){
    const offset=slot*width;
    velocity.set(checkpoints.subarray(offset,offset+3));
    pending.set(checkpoints.subarray(offset+3,offset+5));
    rect.set(checkpoints.subarray(offset+5,offset+5+coordinates));
    circle.set(checkpoints.subarray(offset+5+coordinates,offset+width));
    index=sampleIndex;
  }
  function drawPositions(circular,gain,draw){
    const points=circular?circle:rect,initial=circular?circleStart:rectStart;
    const time=(index-origin)/rate,pendingStart=(index-origin-(index-origin)%stride)/rate;
    for(let i=0;i<count;i++){
      const j=i*2,g=mobility[i]*movingShare(i,pendingStart,time);
      project(points[j]+pending[0]*g,points[j+1]+pending[1]*g,circular);
      const x=initial[j]+gain*(projected[0]-initial[j]);
      const y=initial[j+1]+gain*(projected[1]-initial[j+1]);
      project(x,y,circular);
      const status=culture?category(i,time):0;
      const attachedSeconds=status===2?attachmentAge(i,time):0;
      draw(projected[0],projected[1],initial[j],initial[j+1],status,status===2?spreadAt(attachedSeconds):0,attachedSeconds);
    }
  }
  function cultureSummary(){
    const time=(index-origin)/rate,counts=[0,0,0];
    let totalSpread=0,totalAttachedSeconds=0;
    for(let i=0;i<count;i++){
      const status=category(i,time);
      counts[status]++;
      if(status===2){
        const attachedSeconds=attachmentAge(i,time);
        totalAttachedSeconds+=attachedSeconds;
        totalSpread+=spreadAt(attachedSeconds);
      }
    }
    const attached=counts[2];
    return {counts,meanSpread:attached?totalSpread/attached:0,meanAttachedSeconds:attached?totalAttachedSeconds/attached:0};
  }
  return {width,advance,save,restore,drawPositions,cultureSummary,index:()=>index,z:()=>-velocity[2]/dragTime,plane:()=>[-velocity[0]/dragTime,-velocity[1]/dragTime]};
}
function checkpointReplayMotion(raw,rate,first,last,culture){
  const motion=createReplayMotion(raw,rate,first,culture);
  const span=Math.max(1,Math.round(rate*4));
  const slots=1+Math.floor((last-first)/span);
  const snapshots=new Float64Array(slots*motion.width);
  for(let i=0;i<slots;i++){
    motion.advance(first+i*span);
    motion.save(snapshots,i);
  }
  return {span,snapshots};
}
function prepareReplayMotion(raw,first,last,culture,signal){
  const code=replayAccelerationAt.toString()+'\n'+createReplayMotion.toString()+'\n'+checkpointReplayMotion.toString()+
    '\nself.onmessage=({data})=>{try{const result=checkpointReplayMotion(data.raw,data.rate,data.first,data.last,data.culture);self.postMessage(result,[result.snapshots.buffer]);}catch(error){self.postMessage({error:error.message});}};';
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
  return new Promise((resolve,reject)=>{
    let worker;
    function cleanup(){
      if(worker) worker.terminate();
      URL.revokeObjectURL(url);
      signal.removeEventListener('abort',abort);
    }
    function abort(){cleanup();reject(new Error('Playback closed'));}
    try{worker=new Worker(url);}
    catch(error){cleanup();reject(error);return;}
    signal.addEventListener('abort',abort,{once:true});
    worker.onerror=()=>{cleanup();reject(new Error('Could not prepare cumulative replay'));};
    worker.onmessage=({data})=>{
      cleanup();
      if(data.error) reject(new Error(data.error));
      else resolve(data);
    };
    worker.postMessage({raw,rate:replayRate,first,last,culture});
  });
}
function selectReplayMotion(){
  const {raw,first,last}=replayState;
  if(!raw||!replayOrientation) return;
  const culture=cultureReplay.config(),cultureKey=JSON.stringify(culture);
  const sameOrientation=replayState.preparedOrientation===replayOrientation;
  if(sameOrientation&&replayState.origin===first&&replayState.preparedEnd===last&&replayState.cultureKey===cultureKey) return;
  replayState.preparation?.abort();
  replayState.preparation=null;
  replayState.checkpoints=null;
  replayState.origin=first;
  replayState.preparedEnd=last;
  if(!sameOrientation) replayState.plateRaw=plateAcceleration(raw,replayOrientation);
  replayState.preparedOrientation=replayOrientation;
  replayState.culture=culture;
  replayState.cultureKey=cultureKey;
  const plateRaw=replayState.plateRaw;
  replayState.motion=first<=last?createReplayMotion(plateRaw,replayRate,first,culture):null;
  if(last-first<Math.round(replayRate*4)) return;
  const prep=new AbortController();
  replayState.preparation=prep;
  prepareReplayMotion(plateRaw,first,last,culture,prep.signal).then(checkpoints=>{
    if(!prep.signal.aborted) replayState.checkpoints=checkpoints;
  }).catch(()=>{
    // Seeking still works by integrating directly if a worker is unavailable.
  });
}
function positionReplay(index){
  const {checkpoints,origin}=replayState;
  let motion=replayState.motion;
  if(checkpoints){
    const slot=Math.floor((index-origin)/checkpoints.span);
    const anchor=origin+slot*checkpoints.span;
    if(index<motion.index()||anchor>motion.index()){
      motion.restore(checkpoints.snapshots,slot,anchor);
    }
  }else if(index<motion.index()){
    motion=createReplayMotion(replayState.plateRaw,replayRate,origin,replayState.culture);
    replayState.motion=motion;
  }
  motion.advance(index);
}
async function decodeAcceleration(record){
  if(typeof DecompressionStream==='undefined') throw new Error('Offline decompression unavailable');
  const axes=await Promise.all(record.axes.map(async encoded=>{
    const bytes=Uint8Array.from(atob(encoded.data),c=>c.charCodeAt(0));
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    const buffer=await new Response(stream).arrayBuffer();
    const codes=new Uint16Array(buffer);
    if(codes.length!==record.count) throw new Error('Invalid acceleration sample count');
    return {codes,levels:encoded.levels};
  }));
  return {axes,baseline:record.baseline};
}
function accelerationAt(channel,index){
  return replayAccelerationAt(replayState.raw,channel,index);
}
function replayElapsed(index){return imported?imported.raw.times[index]/1e6:index*replayStep;}
function replayClock(index){
  const total=Math.round((secondsOfDay(clock(D.start))+replayElapsed(index))*1000);
  const padded=(value,length=2)=>String(value).padStart(length,'0');
  return padded(Math.floor(total/3600000)%24)+':'+padded(Math.floor(total/60000)%60)+':'+padded(Math.floor(total/1000)%60)+'.'+padded(total%1000,3);
}
function sampleBound(sec,upper){
  const target=Math.round(sec*1e6), t=imported.raw.times;
  let low=0,high=t.length;
  while(low<high){
    const mid=Math.floor((low+high)/2);
    if(t[mid]<target||(upper&&t[mid]===target)) low=mid+1;
    else high=mid;
  }
  return low;
}
function replayRangeChanged(start,end){
  pauseReplay();
  // The recorder rounds its exported timestamps by up to 1 microsecond.
  const tolerance=1e-6;
  replayState.first=imported?sampleBound(start,false):Math.max(0,Math.ceil((start-tolerance)*replayRate));
  replayState.last=imported?sampleBound(end,true)-1:Math.min(D.samples-1,Math.floor((end+tolerance)*replayRate));
  replayState.sample=replayState.first;
  selectReplayMotion();
  repaintReplayRange();
}
function repaintReplayRange(){
  const {loading,error,first,last}=replayState;
  const count=Math.max(0,last-first+1);
  const ready=!loading&&!error;
  const enabled=ready&&count>0&&Boolean(replayOrientation);
  by('replayOrientation').hidden=!ready;
  by('replayControls').hidden=!enabled;
  by('replayPlay').disabled=!enabled||count<2;
  workspace?.refreshNavigation();
  by('replayRange').textContent=error
    ?'The browser could not prepare the cumulative replay. Try opening the report in a current desktop browser.'
    :loading?'Loading recorded acceleration…'
    :count===0?'No raw samples in the selected range.'
    :recordings[recordingKey].label+' · '+count.toLocaleString('en-US')+(count===1?' raw sample':' raw samples')+' · '+replayClock(first)+' to '+replayClock(last)+' recorder time';
  if(!enabled) return;
  replayScrub.max=String(last-first);
  replayScrub.disabled=first===last;
  replayState.screenWindow=null;
  seekReplay(first);
}
function pauseReplay(){
  if(replayState.animation!==null) cancelAnimationFrame(replayState.animation);
  replayState.animation=null;
  by('replayPlay').textContent='Play';
}
function seekReplay(sample){
  pauseReplay();
  const {first,last}=replayState;
  const index=Math.max(first,Math.min(last,sample));
  positionReplay(index);
  replayState.sample=index;
  showReplaySample();
}
function startReplay(){
  if(replayState.sample===replayState.last) seekReplay(replayState.first);
  replayState.frameAt=performance.now();
  replayState.fromSample=replayState.sample;
  by('replayPlay').textContent='Pause';
  replayState.animation=requestAnimationFrame(advanceReplay);
}
function advanceReplay(now){
  const speed=Number(by('replaySpeed').value);
  const sample=Math.max(replayState.sample,Math.min(replayState.last,replayState.fromSample+Math.floor((now-replayState.frameAt)*replayRate*speed/1000)));
  positionReplay(sample);
  replayState.sample=sample;
  showReplaySample();
  if(sample===replayState.last) pauseReplay();
  else replayState.animation=requestAnimationFrame(advanceReplay);
}
function showReplaySample(){
  const {first,last,sample,culture,motion}=replayState;
  ['X','Y','Z'].forEach((axis,j)=>{
    by('replay'+axis).textContent=fmt(accelerationAt(j,sample),6);
    by('replayPlate'+axis).textContent=fmt(replayAccelerationAt(replayState.plateRaw,j,sample),6);
  });
  replayScrub.value=String(sample-first);
  const time=replayClock(sample);
  replayScrub.setAttribute('aria-valuetext',time);
  by('replayTime').textContent=time+' recorder time · '+fmt(replayElapsed(sample),3)+' s from recording start';
  by('replayBack').disabled=sample===first;
  by('replayNext').disabled=sample===last;
  if(culture) cultureReplay.show(culture,replayElapsed(sample)-replayElapsed(first),motion.cultureSummary());
  showReplayModelFlags();
  drawReplay();
}
const replaySegments={
  moving:{heading:'Moving · robot transport',note:'Replay the selected transport samples. Use the three acceleration traces to inspect starts, stops, and turns.'},
  'moving-pattern':{heading:'Moving · pattern illustration'},
  setdown:{heading:'Set-down · nest contact'},
  seated:{heading:'Seated · vibration screening'}
};
const stageVideoDriveHz=60;
const stageVideoPeaks=new Map();
const transportTrialReference='In the Y-axis-only transport test, lengthwise bands were observed after 20 cycles. The driving frequency and the cycle when bands first appeared are unknown.';
function completedReplaySpectrum(sample){
  const length=D.length||Math.round(8*replayRate);
  const afterCenter=length-1-Math.floor(length/2);
  let low=0,high=W.length;
  while(low<high){
    const mid=Math.floor((low+high)/2);
    if(W[mid][0]+afterCenter<=sample) low=mid+1;
    else high=mid;
  }
  const complete=low-1;
  return complete>=0&&W[complete][0]-Math.floor(length/2)>=replayState.first?complete:-1;
}
function setdownSummary(){
  const {first,last,raw}=replayState;
  const base=raw.baseline;
  let max=-1,at=first;
  for(let i=first;i<=last;i++){
    const x=accelerationAt(0,i)-base[0],y=accelerationAt(1,i)-base[1],z=accelerationAt(2,i)-base[2];
    const square=x*x+y*y+z*z;
    if(square>max){max=square;at=i;}
  }
  return 'Peak acceleration relative to the recording reference was '+fmt(Math.sqrt(max),3)+' m/s² at '+replayClock(at)+' recorder time. This includes any change in sensor orientation relative to the fixed reference.';
}
function modesForReplay(plate){
  const candidates=[];
  M.forEach((mode,column)=>{
    if(mode[0]===plate) candidates.push({mode,column});
  });
  return candidates;
}
function replayThreshold(mode,forcePreview){
  return forcePreview?mode[4]*1e-12/replayBeadMass:mode[5];
}
function replayPeak(windowIndex,column){
  return rangeAmplitude.getFloat32((windowIndex*M.length+column)*4,true);
}
function modePassed(windowIndex,{mode,column},forcePreview){
  const flags=rangeFlags.charCodeAt(windowIndex*M.length+column);
  return forcePreview?replayPeak(windowIndex,column)>replayThreshold(mode,true):(flags&1)!==0;
}
function modeProminent(windowIndex,column){
  return (rangeFlags.charCodeAt(windowIndex*M.length+column)&2)!==0;
}
function peakRatio(windowIndex,{mode,column},forcePreview){
  return replayPeak(windowIndex,column)/replayThreshold(mode,forcePreview);
}
function stageVideoZPeak(windowIndex){
  const cached=stageVideoPeaks.get(windowIndex);
  if(cached) return cached;
  const length=D.length||Math.round(8*replayRate);
  const spacing=replayRate/length;
  if(replayRate/2<=stageVideoDriveHz+spacing+2) return null;
  const first=W[windowIndex][0]-Math.floor(length/2);
  const samples=Float64Array.from({length},(_,i)=>accelerationAt(2,first+i));
  const average=samples.reduce((sum,value)=>sum+value,0)/length;
  let weight=0;
  for(let i=0;i<length;i++){
    const hann=.5-.5*Math.cos(2*Math.PI*i/(length-1));
    samples[i]=(samples[i]-average)*hann;
    weight+=hann;
  }
  // Evaluate only the target and nearby background frequencies on the native 8-second grid.
  function magnitude(frequency){
    const coefficient=2*Math.cos(2*Math.PI*frequency/replayRate);
    let previous=0,older=0;
    for(let i=0;i<length;i++){
      const current=samples[i]+coefficient*previous-older;
      older=previous;
      previous=current;
    }
    const power=previous*previous+older*older-coefficient*previous*older;
    return 2*Math.sqrt(Math.max(0,power))/weight;
  }
  const nearby=[-2,-1,0,1,2].map(i=>magnitude(stageVideoDriveHz+i*spacing));
  let best=2;
  for(const i of [1,3]) if(nearby[i]>nearby[best]) best=i;
  const frequency=stageVideoDriveHz+(best-2)*spacing,peak=nearby[best];
  const background=[];
  for(let i=Math.ceil(.5/spacing);i<=Math.floor(2/spacing);i++){
    background.push(magnitude(frequency-i*spacing),magnitude(frequency+i*spacing));
  }
  const noise=Math.max(percentile(sortedNumbers(background),.5),1e-20);
  const prominence=20*Math.log10(Math.max(peak,1e-20)/noise);
  const qualifies=peak>nearby[best-1]&&peak>nearby[best+1]&&peak>1e-9&&prominence>=6;
  const measured={frequency,peak,prominence,qualifies};
  stageVideoPeaks.set(windowIndex,measured);
  return measured;
}
function stageVideoCoverage(windowIndex){
  const length=D.length||Math.round(8*replayRate);
  const earliestCenter=replayState.first+Math.floor(length/2);
  let firstMatch=windowIndex;
  while(firstMatch>0&&W[firstMatch-1][0]>=earliestCenter&&stageVideoZPeak(firstMatch-1)?.qualifies){
    firstMatch--;
  }
  // Adjacent FFT windows overlap. Count their covered span once.
  const coverage=length+W[windowIndex][0]-W[firstMatch][0];
  return {seconds:coverage/replayRate,strength:1-Math.exp(-coverage/(3*length))};
}
function consecutiveModeWindows(index,candidate,forcePreview){
  const length=D.length||Math.round(8*replayRate);
  const earliestCenter=replayState.first+Math.floor(length/2);
  let first=index;
  while(first>0&&W[first-1][0]>=earliestCenter&&modePassed(first-1,candidate,forcePreview)){
    first--;
  }
  return index-first+1;
}
function setReplayTargets(){
  replayTarget.replaceChildren(new Option('Auto · highest peak / threshold','auto'));
  for(const {mode,column} of modesForReplay(replayPlate.value)){
    replayTarget.append(new Option('Mode '+mode[1]+' · '+fmt(mode[2],1)+' Hz',String(column)));
  }
}
function showReplayModelFlags(){
  const segment=replaySegment.value,plate=replayPlate.value;
  if(replayState.culture){
    const key='culture|'+segment;
    if(replayState.screenWindow===key) return;
    replayState.screenWindow=key;
    replayState.pattern=null;
    by('replayModeHeading').textContent=segment==='seated'?'Seated · nest vibration'
      :segment==='setdown'?'Set-down · nest contact':'Moving · robot transport';
    by('replayModeNote').textContent=segment==='seated'
      ?'This segment uses the selected nest samples and smaller illustrative motion for cells that can still move.'
      :segment==='setdown'?'This segment uses the selected acceleration around contact with the nest.'
      :'This segment uses the selected robot-transfer samples, including starts, stops and turns.';
    for(const id of ['replayModeTable','replayGridNote','replayTrialNote','replayRectPatternControl','replaySeatedReferenceControl','replayThresholdControl','replayTargetControl','replayThresholdNote']) by(id).hidden=true;
    return;
  }
  const oneWell=plate.startsWith('1 Well'),sixWell=plate.startsWith('6 Well');
  const circular=plate.includes('Circular');
  const movingPattern=segment==='moving-pattern';
  const rectangularPattern=movingPattern&&!circular;
  const showTransportTrial=segment==='moving'&&oneWell;
  const seatedSix=segment==='seated'&&sixWell;
  const seatedReference=seatedSix?replaySeatedReference.value:'';
  const showTarget=movingPattern||(segment==='seated'&&(!seatedSix||seatedReference==='modes'));
  const showThreshold=showTarget||seatedReference==='speaker17';
  const forcePreview=showThreshold&&replayThresholdBasis.value==='force';
  const index=segment==='seated'||movingPattern?completedReplaySpectrum(replayState.sample):-1;
  const selected=showTarget&&replayTarget.value!=='auto'?Number(replayTarget.value):null;
  const key=[segment,plate,index,replayState.first,replayState.last,rectangularPattern?replayRectPattern.value:'',seatedReference,forcePreview,selected].join('|');
  if(replayState.screenWindow===key) return;
  replayState.screenWindow=key;
  replayState.pattern=null;
  const note=by('replayModeNote'),table=by('replayModeTable'),patternNote=by('replayGridNote'),trial=by('replayTrialNote');
  by('replayModeHeading').textContent=replaySegments[segment].heading;
  table.hidden=true;
  patternNote.hidden=true;
  by('replayRectPatternControl').hidden=!rectangularPattern;
  by('replaySeatedReferenceControl').hidden=!seatedSix;
  by('replayThresholdControl').hidden=!showThreshold;
  by('replayTargetControl').hidden=!showTarget;
  by('replayThresholdNote').hidden=!forcePreview;
  trial.hidden=!movingPattern&&!showTransportTrial&&!seatedSix;
  if(movingPattern){
    trial.textContent=circular
      ?'Rings illustrate a rotationally symmetric wave pattern. The .txt model supplies frequency, spacing, and threshold.'
      :'Choose lengthwise lines for a one-direction illustration or grid for crossing directions. The .txt model supplies frequency, spacing, and threshold.'+(oneWell?' '+transportTrialReference:'');
  }else if(showTransportTrial){
    trial.textContent=transportTrialReference;
  }else if(seatedSix){
    trial.textContent=seatedReference==='modes'
      ?'The seated replay assumes nest contact under all six well bottoms. The .txt supplies the target, spacing and acceleration threshold. Solving the actual liquid response requires a separate run.'
      :seatedReference==='speaker17'
      ?'The seated replay assumes nest contact under all six well bottoms. The speaker trial showed rings at about 17 Hz. The .txt supplies the 16.9 Hz reference and modeled spacing.'
      :'In the 60 Hz Z-axis stage test, only one well bottom touched the vibrating surface and showed rings. The seated replay assumes nest contact under all six well bottoms. Ring buildup is illustrative because the clip begins with rings already visible.'+
        (seatedReference==='auto'?' Auto tries 16.9 Hz, then the 60 Hz stage reference, then the other .txt modes.':' The stage check requires a Z-axis peak near 60 Hz with at least 6 dB of local prominence.');
  }
  if(segment==='moving'){note.textContent=replaySegments.moving.note;return;}
  if(segment==='setdown'){note.textContent=setdownSummary();return;}
  if(index<0){
    note.textContent=completedReplaySpectrum(replayState.last)<0
      ?'No fully contained FFT window in this range. Choose at least 8 seconds of data from this segment.'
      :'Waiting for the first fully contained FFT window to finish. The beads start in their initial layout.';
    return;
  }
  const modes=modesForReplay(plate);
  const flagged=modes.filter(c=>modePassed(index,c,forcePreview));
  flagged.sort((a,b)=>peakRatio(index,b,forcePreview)-peakRatio(index,a,forcePreview));
  const count=flagged.length;
  const requested=modes.find(c=>c.column===selected);
  const displayed=requested?[requested]:flagged.slice(0,3);
  note.textContent='Completed FFT centered at '+clock(W[index][1])+' · '+count+' of '+modes.length+' resolvable modes above threshold.'+(!requested&&count>3?' Top three shown.':'');
  rows('replayModeRows',displayed.map(c=>{
    const m=c.mode;
    return row([m[1],fmt(m[2],1)+' Hz',fmt(replayPeak(index,c.column),6),fmt(replayThreshold(m,forcePreview),6),fmt(peakRatio(index,c,forcePreview),2)+'×',modeProminent(index,c.column)?'Yes':'No',fmt(m[3],2)+' mm']);
  }));
  table.hidden=displayed.length===0;
  const speaker=seatedSix&&flagged.find(c=>Math.abs(c.mode[2]-16.9)<.001);
  if(seatedReference==='stage60'||(seatedReference==='auto'&&!speaker)){
    const observed=stageVideoZPeak(index);
    if(observed?.qualifies){
      const {seconds,strength}=stageVideoCoverage(index);
      replayState.pattern={shape:'rings',guideRings:5,strength};
      patternNote.hidden=false;
      patternNote.textContent='60 Hz Z-axis stage reference · '+fmt(observed.frequency,3)+' Hz measured Z peak · '+fmt(observed.peak,6)+' m/s² · '+fmt(observed.prominence,1)+' dB above local background. Consecutive matching windows cover '+fmt(seconds,1)+' s. Illustrative rings build in all six wells.';
      return;
    }
    if(seatedReference==='stage60'){
      patternNote.hidden=false;
      patternNote.textContent=observed?'No prominent Z-axis peak near 60 Hz in this window.':'The sample rate is too low to screen 60 Hz and its local background.';
      return;
    }
  }
  const candidate=requested||(seatedReference==='speaker17'?speaker:(seatedReference==='auto'&&speaker)||flagged[0]);
  patternNote.hidden=false;
  if(!candidate){
    patternNote.textContent=seatedReference==='speaker17'?'The 16.9 Hz reference peak is at or below its threshold.':'No resolvable .txt mode exceeds its threshold in this window.';
    return;
  }
  const mode=candidate.mode;
  const peak=replayPeak(index,candidate.column);
  const threshold=replayThreshold(mode,forcePreview);
  const reference=forcePreview?'fixed-force reference':'model threshold';
  const measurement=fmt(mode[2],1)+' Hz · '+fmt(peak,6)+' m/s² measured · '+fmt(threshold,6)+' m/s² '+reference;
  const prominence=modeProminent(index,candidate.column)?'At least 6 dB above local background.':'Below 6 dB local prominence.';
  const df=D.df||.125;
  const nearest=Math.round(mode[2]/df);
  const bins=[nearest-1,nearest,nearest+1].map(bin=>fmt(bin*df,3)).join(', ');
  note.textContent+=' Selected target bins '+bins+' Hz.';
  if(!modePassed(index,candidate,forcePreview)){
    patternNote.textContent=measurement+'. The measured peak is at or below its threshold. '+prominence;
    return;
  }
  const shape=circular?'rings':movingPattern&&replayRectPattern.value==='lines'?'bands':'grid';
  const qualifying=movingPattern?consecutiveModeWindows(index,candidate,forcePreview):0;
  replayState.pattern={shape,mode,strength:movingPattern?1-Math.exp(-qualifying/2.5):1};
  const label=shape==='bands'?'lengthwise lines':shape;
  patternNote.textContent='Illustrative '+label+' · mode '+mode[1]+' at '+measurement+' · '+fmt(mode[3],2)+' mm spacing. Peak '+fmt(peakRatio(index,candidate,forcePreview),2)+'× the '+reference+'. '+prominence+
    (movingPattern?' '+qualifying+(qualifying===1?' consecutive qualifying window.':' consecutive qualifying windows.'):'')+
    (mode[2]>70?' The speaker trial found no bead patterns at its tested frequencies above 70 Hz.':'');
}

function drawReplay(){
  if(workspace&&workspace.view!=='cell-vibration-simulation') return;
  if(!replayState.motion||replayState.loading||replayState.first>replayState.last) return;
  drawReplayLiquid();
  replaySurface.draw();
  drawReplayWave();
}
const replayPlateLayouts={
  '1 Well Microplate Rectangular Greiner':{
    rows:1,columns:1,circular:false,plateLengthMm:127.76,plateWidthMm:85.48,
    wellLengthMm:115.10,wellWidthMm:78.45,wellDepthMm:12.25,areaMm2:9500,fillMl:20,
    pitchXMm:0,pitchYMm:0,reference:'Greiner CELLSTAR 670180'
  },
  '8 Well Rectangular':{
    rows:2,columns:4,circular:false,plateLengthMm:128,plateWidthMm:86,
    wellLengthMm:27.90,wellWidthMm:37.60,wellDepthMm:11.60,areaMm2:1050,fillMl:null,
    pitchXMm:30.71,pitchYMm:40.58,reference:'Thermo Scientific Nunc 167064'
  },
  '6 Well Microplate Circular':{
    rows:2,columns:3,circular:true,plateLengthMm:127.76,plateWidthMm:85.48,
    wellLengthMm:35.00,wellWidthMm:35.00,wellDepthMm:16.50,areaMm2:960,fillMl:5,
    pitchXMm:39,pitchYMm:39,reference:'Greiner CELLSTAR 657160'
  },
  '12 Well Microplate Circular':{
    rows:3,columns:4,circular:true,plateLengthMm:127.89,plateWidthMm:85.60,
    wellLengthMm:22.11,wellWidthMm:22.11,wellDepthMm:17.50,areaMm2:383,fillMl:null,
    pitchXMm:26.01,pitchYMm:26.01,reference:'Corning Costar 3513'
  }
};
let replayLiquid=null;
const fluidGravity=9.80665;
const fluidCapillaryFactor=.072/1000;
function surfaceFrequency(k,depthMeters,capillaryFactor){
  return Math.sqrt((fluidGravity*k+capillaryFactor*k**3)*Math.tanh(k*depthMeters));
}
function computeLiquidResponse(layout,depthMm,capillaryFactor,dampingRatio){
  const {first,last,plateRaw}=replayState;
  const axes=[layout.wellLengthMm,layout.wellWidthMm].map((spanMm,axis)=>{
    const span=spanMm/1000;
    const k=layout.circular?2*firstCircularLateralRoot/span:Math.PI/span;
    const omega=surfaceFrequency(k,depthMm/1000,capillaryFactor);
    // Project the static acceleration-induced tilt onto the first odd mode.
    const wallCoefficient=layout.circular?span/(firstCircularLateralRoot**2-1):4*span/Math.PI**2;
    const gain=wallCoefficient/(fluidGravity+capillaryFactor*k*k);
    const decay=dampingRatio*omega;
    const damped=omega*Math.sqrt(1-dampingRatio**2);
    const envelope=Math.exp(-decay/replayRate);
    const cos=envelope*Math.cos(damped/replayRate);
    const sin=envelope*Math.sin(damped/replayRate)/damped;
    const a=cos+decay*sin,b=sin,c=-omega*omega*sin,d=cos-decay*sin;
    const elevationMm=new Float32Array(last-first+1);
    let displacement=0,velocity=0;
    for(let i=first;i<last;i++){
      const equilibrium=(plateRaw.baseline[axis]-replayAccelerationAt(plateRaw,axis,i))*gain;
      const offset=displacement-equilibrium;
      displacement=equilibrium+a*offset+b*velocity;
      velocity=c*offset+d*velocity;
      elevationMm[i-first+1]=1000*displacement;
    }
    return {frequency:omega/(2*Math.PI),elevationMm};
  });
  return axes;
}
function drawReplayLiquid(){
  if(!replayState.motion) return;
  const layout=replayPlateLayouts[replayPlate.value];
  if(!layout) return;
  const {first,last,sample,culture}=replayState;
  const fill=culture?culture.fillMl:layout.fillMl;
  const capillaryFactor=culture?culture.tension*1e-3/culture.density:fluidCapillaryFactor;
  const dampingRatio=culture?Math.min(.85,.10*culture.viscosity*1000/culture.density):.10;
  const key=[replayPlate.value,first,last,fill,capillaryFactor,dampingRatio,Boolean(culture),replayOrientation].join('|');
  if(replayLiquid?.key!==key){
    const depth=fill===null?null:1000*fill/layout.areaMm2;
    const footprint=fmt(layout.plateLengthMm,2)+' × '+fmt(layout.plateWidthMm,2)+' mm';
    const inside=layout.circular?'Ø '+fmt(layout.wellLengthMm,2)+' mm':fmt(layout.wellLengthMm,2)+' × '+fmt(layout.wellWidthMm,2)+' mm';
    by('replayGeometry').textContent=layout.reference+' · plate '+footprint+' · well '+inside+' × '+fmt(layout.wellDepthMm,2)+' mm deep · bottom area '+fmt(layout.areaMm2/100,2)+' cm².';
    by('replayFill').textContent=depth===null?'Not specified':fill+' mL';
    by('replayDepth').textContent=depth===null?'—':fmt(depth,2)+' mm';
    by('replayLiquidMissing').hidden=depth!==null;
    by('replayLiquidDetails').hidden=depth===null;
    by('replayLiquidModel').textContent='Uses first lateral sloshing modes along plate X (length) and plate Y (width) after applying the sensor orientation. The sections use an enlarged vertical scale. '+(culture
      ?'Uses the selected medium’s density and surface tension, with assumed damping scaled by kinematic viscosity. The motion replay uses a separate illustrative drag estimate.'
      :'Uses water-like density and surface tension, vertical walls, and a fixed 10% damping ratio. Bead trajectories and the 60 Hz stage illustration are schematic.');
    const axes=depth===null?null:computeLiquidResponse(layout,depth,capillaryFactor,dampingRatio);
    replayLiquid={key,depth,axes};
    if(axes){
      by('replayLiquidFrequencies').textContent='Estimated first lateral modes · X '+fmt(axes[0].frequency,2)+' Hz · Y '+fmt(axes[1].frequency,2)+' Hz';
      by('replayRadialFrequency').hidden=!layout.circular;
      if(layout.circular){
        const roots=[3.831706,7.015587,10.173468,13.323692,16.470630,19.615859];
        const modes=roots.map((root,index)=>({index:index+1,frequency:surfaceFrequency(2000*root/layout.wellLengthMm,depth/1000,capillaryFactor)/(2*Math.PI)}));
        const closest=modes.reduce((best,mode)=>Math.abs(mode.frequency-30)<Math.abs(best.frequency-30)?mode:best);
        by('replayRadialFrequency').textContent='For a hypothetical 30 Hz surface response to the 60 Hz drive, the nearest estimated axisymmetric mode is '+fmt(closest.frequency,2)+' Hz (radial mode '+closest.index+'). This estimate uses a freely moving contact line.';
      }
    }
  }
  const {depth,axes}=replayLiquid;
  if(!axes) return;
  const wallRise=axes.map(axis=>axis.elevationMm[sample-first]);
  by('replayLiquidResponse').textContent='Estimated wall rise · X '+fmt(wallRise[0],3)+' mm · Y '+fmt(wallRise[1],3)+' mm';
  by('replayLiquidLimit').hidden=wallRise.every(rise=>Math.abs(rise)<.25*Math.min(depth,layout.wellDepthMm-depth));
  drawLiquidProfiles(layout,depth,wallRise);
}
function drawLiquidProfiles(layout,depth,wallRise){
  const el=by('replayLiquidSurface');
  const {width,height}=el.getBoundingClientRect();
  if(!width||!height) return;
  const ratio=Math.min(devicePixelRatio||1,2);
  el.width=Math.round(width*ratio);el.height=Math.round(height*ratio);
  const ctx=el.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const half=width/2,gap=12,base=height-24,top=16,sectionHeight=base-top;
  const verticalScale=sectionHeight/layout.wellDepthMm;
  ctx.font='12px system-ui';
  ctx.textAlign='center';
  [layout.wellLengthMm,layout.wellWidthMm].forEach((span,axis)=>{
    const panelLeft=axis*half;
    const panelWidth=half-2*gap;
    const fullSpan=Math.max(layout.wellLengthMm,layout.wellWidthMm);
    const profileWidth=panelWidth*span/fullSpan;
    const center=panelLeft+half/2;
    const left=center-profileWidth/2,right=center+profileWidth/2;
    ctx.save();
    ctx.beginPath();ctx.rect(left,top,profileWidth,sectionHeight);ctx.clip();
    ctx.fillStyle='#edf5f1';ctx.fillRect(left,top,profileWidth,sectionHeight);
    const waterline=new Path2D();
    for(let i=0;i<=40;i++){
      const q=2*i/40-1;
      const s=layout.circular?firstCircularWaveShape(q):Math.sin(Math.PI*q/2);
      const y=base-(depth+wallRise[axis]*s)*verticalScale;
      if(i===0) waterline.moveTo(left,y);
      else waterline.lineTo(left+i*profileWidth/40,y);
    }
    const fill=new Path2D(waterline);
    fill.lineTo(right,base);fill.lineTo(left,base);fill.closePath();
    ctx.fillStyle='#a1d7cd';ctx.fill(fill);
    ctx.strokeStyle='#096855';ctx.lineWidth=1.5;ctx.stroke(waterline);
    ctx.restore();
    ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(left,base);ctx.lineTo(right,base);ctx.lineTo(right,top);
    ctx.strokeStyle='#8ca8a5';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle='#385560';ctx.fillText((axis===0?'X length':'Y width')+' · '+fmt(span,2)+' mm',center,height-7);
  });
}
function drawReplayPlate(ctx,width,height,layout){
  const {rows,columns,plateLengthMm,plateWidthMm,wellLengthMm,wellWidthMm,pitchXMm,pitchYMm}=layout;
  const multiwell=rows*columns>1;
  const pixelsPerMm=Math.min((width-30)/plateLengthMm,(height-32)/plateWidthMm);
  const plateWidth=plateLengthMm*pixelsPerMm;
  const plateHeight=plateWidthMm*pixelsPerMm;
  const left=-plateWidth/2,top=-plateHeight/2;
  const halfWidth=wellLengthMm*pixelsPerMm/2;
  const halfHeight=wellWidthMm*pixelsPerMm/2;
  ctx.beginPath();ctx.roundRect(left,top,plateWidth,plateHeight,Math.min(13,plateHeight*.06));
  ctx.fillStyle='#183443';ctx.fill();
  ctx.strokeStyle='#597a86';ctx.lineWidth=1.2;ctx.stroke();
  ctx.fillStyle='#b9d2d6';
  ctx.font='600 '+Math.max(9,Math.min(12,plateHeight*.062))+'px system-ui';
  ctx.textAlign='center';ctx.textBaseline='middle';
  const wells=[];
  for(let row=0;row<rows;row++){
    const y=(row-(rows-1)/2)*pitchYMm*pixelsPerMm;
    if(multiwell) ctx.fillText(String.fromCharCode(65+row),left-8,y);
    for(let col=0;col<columns;col++){
      const x=(col-(columns-1)/2)*pitchXMm*pixelsPerMm;
      if(multiwell&&row===0) ctx.fillText(String(col+1),x,top-8);
      wells.push({x,y,halfWidth,halfHeight});
    }
  }
  return {wells,pixelsPerMm};
}
function drawReplayWell(){
  const el=by('replayWell');
  const {width,height}=el.getBoundingClientRect();
  if(!width||!height) return;
  const ratio=Math.min(devicePixelRatio||1,2);
  el.width=Math.round(width*ratio);el.height=Math.round(height*ratio);
  const ctx=el.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.translate(width/2,height/2);
  const plateLayout=replayPlateLayouts[replayPlate.value];
  if(!plateLayout) return;
  const {circular}=plateLayout;
  const {wells,pixelsPerMm}=drawReplayPlate(ctx,width,height,plateLayout);
  const gain=Number(by('replayGain').value);
  const {culture,motion}=replayState;
  const z=Math.tanh(gain*replayState.motion.z()/2);
  const pattern=replayState.pattern;
  const shape=pattern?.shape||'none';
  const spacing=pattern?.mode?.[3]||0;
  const seated=!culture&&replaySegment.value==='seated';
  const [responseX,responseY]=replayState.motion.plane();
  const driftX=-.035*Math.tanh(gain*responseX/2);
  const driftY=.035*Math.tanh(gain*responseY/2);
  el.dataset.pattern=shape;
  el.dataset.grid=shape==='grid'?'on':'off';
  el.dataset.culture=culture?.type||'bead';
  const pilot=cultureUsesNih3t3Pilot(culture);
  el.dataset.morphologyEngine=pilot?'compucell3d':culture?'illustrative':'bead';
  el.setAttribute('aria-describedby',culture?'cultureCaption cultureLegend':'replayWellCaption');
  const plateLabel=wells.length+' '+(circular?'circular':'rectangular')+' wells in '+plateLayout.rows+' rows and '+plateLayout.columns+' columns. ';
  el.setAttribute('aria-label',plateLabel+(culture
    ?'Illustrative '+cultureProfiles[culture.type].label+' motion driven by recorded acceleration'
    :pattern?.guideRings
    ?'60 Hz stage reference with illustrative ring buildup in all six wells'
    :pattern
    ?'Illustrative bead '+shape+' with '+fmt(spacing,2)+' millimeter modeled spacing'
    :seated?'Illustrative small bead motion in seated wells':'Illustrative bead motion driven by recorded acceleration'));
  const points=[];
  motion.drawPositions(circular,gain,(x,y,initialX,initialY,category,spread,attachedSeconds)=>{
    const pilotCells=pilot?nih3t3Frame(culture,attachedSeconds).cells:null;
    const contour=pilotCells?.[points.length%pilotCells.length].outline;
    points.push([x,y,initialX,initialY,category,spread,contour]);
  });
  const dot=height<230?1.15:1.4;
  const age=culture?culture.ageSeconds+replayElapsed(replayState.sample)-replayElapsed(replayState.first):0;
  const fusion=culture?muscleFusionProgress(culture,age):0;
  const myotube=fusion?cultureMyotubeOutline(cultureProfiles[culture.type],fusion):null;
  const frame={circular,z,pattern,spacing,seated,driftX,driftY,points,dot,pixelsPerMm,multiwell:wells.length>1,culture,myotube,surface:replayState.surface};
  wells.forEach((well,index)=>drawBeadWell(ctx,well,frame,index));
}
function drawBeadWell(ctx,{x,y,halfWidth,halfHeight},frame,wellIndex){
  const {circular,z,pattern,spacing,seated,driftX,driftY,points,multiwell,pixelsPerMm}=frame;
  const shape=pattern?.shape||'none';
  const guideRings=pattern?.guideRings;
  ctx.save();ctx.translate(x,y);
  const outline=()=>{
    ctx.beginPath();
    if(circular) ctx.arc(0,0,halfHeight,0,2*Math.PI);
    else ctx.roundRect(-halfWidth,-halfHeight,halfWidth*2,halfHeight*2,Math.min(15,halfHeight*.2));
  };
  const gradient=ctx.createLinearGradient(0,-halfHeight,0,halfHeight);
  gradient.addColorStop(0,'#214b59');gradient.addColorStop(1,'#142e3c');
  outline();ctx.fillStyle=gradient;ctx.fill();
  ctx.strokeStyle=z<0?'#a1bfdb':'#a4e5d4';
  ctx.globalAlpha=.42+.54*Math.abs(z);
  ctx.lineWidth=multiwell?1+1.4*Math.abs(z):1.5+3*Math.abs(z);
  ctx.stroke();ctx.globalAlpha=1;
  const pitch=guideRings?halfHeight*.8/guideRings:spacing*pixelsPerMm;
  const strength=pattern?.strength??1;
  const margin=pixelsPerMm*.25;
  const limitX=pitch?Math.floor((halfWidth-margin)/pitch):0;
  const limitY=guideRings||(pitch?Math.floor((halfHeight-margin)/pitch):0);
  outline();ctx.clip();
  if(frame.culture&&frame.surface) tintWaveSurface(ctx,halfWidth,halfHeight,frame.surface);
  if(pattern){
    ctx.strokeStyle=guideRings?'#f2bd86':'#75cabb';
    ctx.globalAlpha=guideRings ? .32+.40*strength : .27*strength;
    ctx.lineWidth=1;
    ctx.beginPath();
    if(shape==='grid'){
      for(let i=-limitX;i<=limitX;i++){
        ctx.moveTo(i*pitch,-halfHeight);ctx.lineTo(i*pitch,halfHeight);
      }
    }
    if(shape==='rings'){
      for(let i=1;i<=limitY;i++){
        ctx.moveTo(i*pitch,0);
        ctx.arc(0,0,i*pitch,0,2*Math.PI);
      }
    }else{
      for(let i=-limitY;i<=limitY;i++){
        ctx.moveTo(-halfWidth,i*pitch);ctx.lineTo(halfWidth,i*pitch);
      }
    }
    ctx.stroke();
    ctx.globalAlpha=1;
  }
  function bandCoordinate(value,limit){
    const target=pitch*Math.max(-limit,Math.min(limit,Math.round(value/pitch)));
    return target+Math.max(-pitch*.11,Math.min(pitch*.11,(value-target)*.18));
  }
  const dot=multiwell?Math.max(.52,Math.min(1.1,Math.min(halfWidth,halfHeight)*.026)):frame.dot;
  // Sample different beads in each cell so the full plate stays legible at replay scale.
  const step=multiwell?3:1;
  const offset=wellIndex*29;
  if(frame.culture){
    const {diameter,type}=frame.culture;
    const radius=dot*diameter/16;
    const outline=cultureProfiles[type].spread;
    for(const [category,color] of cultureColors.entries()){
      ctx.fillStyle=color;
      ctx.beginPath();
      for(let i=0;i<points.length;i+=step){
        const pointIndex=(i+offset)%points.length;
        const [x,y,,,status,spread,contour]=points[pointIndex];
        if(status!==category) continue;
        const px=x*halfWidth,py=y*halfHeight;
        const angle=2*Math.PI*(pointIndex*.61803398875%1);
        const shape=frame.myotube&&status===2&&pointIndex%4===0?frame.myotube:outline;
        if(contour) appendNih3t3Outline(ctx,px,py,2*radius/nih3t3Pilot.seedDiameterUm,contour,angle);
        else appendCultureOutline(ctx,px,py,radius,shape,spread,angle);
      }
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  ctx.fillStyle='#ffa456';
  ctx.beginPath();
  const {minimumMicrons,maximumMicrons}=replayBeadGrade;
  for(let i=0;i<points.length;i+=step){
    const pointIndex=(i+offset)%points.length;
    const [x,y,initialX,initialY]=points[pointIndex];
    const radiusSq=circular?initialX*initialX+initialY*initialY:Math.max(Math.abs(initialX),Math.abs(initialY))**2;
    let px=(seated?initialX+driftX*(1-radiusSq):x)*halfWidth;
    let py=(seated?initialY+driftY*(1-radiusSq):y)*halfHeight;
    if(shape==='grid'){
      px+=(bandCoordinate(initialX*halfWidth,limitX)-px)*strength;
      py+=(bandCoordinate(initialY*halfHeight,limitY)-py)*strength;
    }else if(shape==='bands'){
      px+=(initialX*halfWidth-px)*strength*.75;
      py+=(bandCoordinate(initialY*halfHeight,limitY)-py)*strength;
    }else if(shape==='rings'){
      const r=halfHeight*Math.sqrt(radiusSq);
      if(r>0){
        const ring=bandCoordinate(r,limitY);
        px+=(initialX*halfWidth*ring/r-px)*strength;
        py+=(initialY*halfHeight*ring/r-py)*strength;
      }
    }
    const diameter=minimumMicrons+(maximumMicrons-minimumMicrons)*(pointIndex*.61803398875%1);
    const beadRadius=dot*diameter/maximumMicrons;
    ctx.moveTo(px+beadRadius,py);ctx.arc(px,py,beadRadius,0,2*Math.PI);
  }
  ctx.fill();ctx.restore();
}
function drawReplayWave(){
  const c=chart('replayWave'), {ctx,x,y,w,h}=c;
  const {sample,first,last}=replayState;
  const radius=Math.round(replayRate/2);
  const lo=Math.max(first,sample-radius), hi=Math.min(last,sample+radius);
  const points=[[],[],[]];
  let max=.1;
  for(let i=lo;i<=hi;i++){
    for(let j=0;j<3;j++){
      const a=accelerationAt(j,i);
      points[j].push([(i-sample)*replayStep,a]);
      max=Math.max(max,Math.abs(a));
    }
  }
  const scale=niceUpper(max);
  axis(c,[[-.5,'−0.5'],[0,'0'],[.5,'+0.5']],ticks([-scale,-scale/2,0,scale/2,scale]),'Seconds from playhead · m/s²',-.5,.5,-scale,scale);
  const colors=['#a45517','#096855','#166b9b'];
  points.forEach((values,j)=>{
    path(c,values,-.5,.5,-scale,scale,colors[j]);
    if(values.length===1){
      ctx.fillStyle=colors[j];ctx.fillRect(x+w/2-2,y+h-(values[0][1]+scale)/(2*scale)*h-2,4,4);
    }
  });
  cursor(c,0,-.5,.5,'#516873');
}
let replayRequested=false;
function ensureReplayRaw(){
  if(replayRequested) return;
  replayRequested=true;
  const id='replay-'+recordingKey;
  const rawData=imported?Promise.resolve(imported.raw)
    :(workspace?workspace.load(id):Promise.resolve(reportPayload(id))).then(decodeAcceleration);
  rawData.then(raw=>{
    if(lifecycle.signal.aborted) return;
    replayState.raw=raw;
    replayState.loading=false;
    selectReplayMotion();
    repaintReplayRange();
    if(rangeLo!==0||rangeHi!==W.length) updateSelectedSpectrum();
  }).catch(error=>{
    if(lifecycle.signal.aborted) return;
    replayState.error=error;
    replayState.loading=false;
    repaintReplayRange();
    if(rangeLo!==0||rangeHi!==W.length) updateSelectedSpectrum();
  });
}
function initializeReplay(){
  const orientation=by('replayOrientation');
  for(const input of orientation.querySelectorAll('input')) input.checked=input.value===replayOrientation;
  updateReplayOrientation();
  orientation.onchange=({target})=>{
    if(target.value===replayOrientation) return;
    replayOrientation=target.value;
    if(imported) imported.replayOrientation=replayOrientation;
    else exampleReplayOrientations.set(recordingKey,replayOrientation);
    pauseReplay();
    updateReplayOrientation();
    selectReplayMotion();
    repaintReplayRange();
  };
  for(const label of plates) replayPlate.append(new Option(label,label));
  replayPlate.value=plates.find(p=>p.startsWith('1 Well'))||plates[0];
  setReplayTargets();
  cultureReplay.refresh();
  replayPlate.onchange=()=>{setReplayTargets();cultureReplay.refresh();refreshReplayScenario();};
  replayTarget.onchange=()=>{showReplayModelFlags();drawReplayWell();};
  replayRectPattern.onchange=()=>{showReplayModelFlags();drawReplayWell();};
  replaySeatedReference.onchange=()=>{showReplayModelFlags();drawReplayWell();};
  replayThresholdBasis.onchange=()=>{showReplayModelFlags();drawReplayWell();};
  replaySegment.onchange=refreshReplayScenario;
  by('replayGain').onchange=drawReplayWell;
  replayScrub.oninput=()=>seekReplay(replayState.first+Number(replayScrub.value));
  by('replayPlay').onclick=()=>replayState.animation===null?startReplay():pauseReplay();
  by('replayReset').onclick=()=>{replaySurface.reset();seekReplay(replayState.first);};
  by('replayBack').onclick=()=>seekReplay(replayState.sample-Math.round(replayRate));
  by('replayNext').onclick=()=>seekReplay(replayState.sample+Math.round(replayRate));
  by('replaySpeed').onchange=()=>{if(replayState.animation!==null){pauseReplay();startReplay();}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pauseReplay();},{signal:lifecycle.signal});
  if(!workspace||workspace.view==='cell-vibration-simulation') ensureReplayRaw();
  if(workspace) document.addEventListener('incv6:route',()=>{
    if(workspace.view==='cell-vibration-simulation') ensureReplayRaw();
    else {pauseReplay();replaySurface.pause();}
    schedulePlots();
  },{signal:lifecycle.signal});
}

const replaySurface=mountReplaySurface(()=>{
  const {first,sample,culture}=replayState;
  const layout=replayPlateLayouts[replayPlate.value];
  return {layout,segment:replaySegment.value,recordingKey,orientation:replayOrientation,time:replayElapsed(sample),culture,
    fill:culture?culture.fillMl:layout?.fillMl,
    wallRise:replayLiquid?.axes?.map(axis=>axis.elevationMm[sample-first])};
},surface=>{
  replayState.surface=surface;
  drawReplayWell();
},lifecycle.signal);
initializeReplay();
by('rangeReset').click();
initializeRotation();
return ()=>{
  lifecycle.abort();
  stopSelectedSpectrum();
  replayState.preparation?.abort();
  pauseReplay();
  if(redrawId!==null) cancelAnimationFrame(redrawId);
};
}
const reportHeader=document.querySelector('header');
const reportMain=document.querySelector('main');
const headerTemplate=reportHeader.cloneNode(true);
const mainTemplate=reportMain.cloneNode(true);
const model=workspace?workspace.payload('model'):reportPayload('dataset-original').modes.map(row=>row.slice(0,6));
let currentHeader=reportHeader,currentMain=reportMain;
let disposeReport=null,disposeCfd=null,importedRecording=null;
const exampleReplayOrientations=new Map();
const initialKey=new URL(location.href).searchParams.get('recording');
let recordingRequest=0,currentRecordingKey;

function mountRecording(key){
  if(disposeReport){
    disposeReport();
    disposeCfd?.();
    const header=headerTemplate.cloneNode(true),main=mainTemplate.cloneNode(true);
    currentHeader.replaceWith(header);currentMain.replaceWith(main);
    currentHeader=header;currentMain=main;
  }
  disposeReport=mountReport(key,key==='imported'?importedRecording:null);
  disposeCfd=mountCfdReplay();
  currentRecordingKey=key;
  workspace?.recordingReady(key);
}
function showRecording(key){
  const request=++recordingRequest;
  if(!workspace||key==='imported'||workspace.has('dataset-'+key)){
    mountRecording(key);
    return;
  }
  workspace.setStatus('Loading recording…');
  workspace.load('dataset-'+key).then(()=>{
    if(request===recordingRequest) mountRecording(key);
  },()=>{
    if(request!==recordingRequest) return;
    workspace.setStatus('Could not load the recording. Choose a recording to retry.');
    by('recordingSelect').value=currentRecordingKey??'';
  });
}
function switchRecording(key){
  const url=new URL(location.href);
  if(key==='original'||key==='imported') url.searchParams.delete('recording');
  else url.searchParams.set('recording',key);
  url.hash='';
  history.replaceState(null,'',url.href);
  showRecording(key);
  window.scrollTo({top:0,behavior:'instant'});
}
const importForm=by('importForm');
importForm.addEventListener('submit',e=>{
  e.preventDefault();
  const file=by('importCsv').files[0];
  if(!file) return;
  const button=importForm.querySelector('button');
  const status=by('importStatus');
  button.disabled=true;
  status.dataset.state='loading';
  status.textContent='Starting local analysis…';
  const url=URL.createObjectURL(new Blob([by('csvAnalyzer').textContent],{type:'text/javascript'}));
  let worker;
  function finish(error){
    if(worker) worker.terminate();
    URL.revokeObjectURL(url);
    button.disabled=false;
    if(error){
      status.dataset.state='error';
      status.textContent=error;
    }
  }
  try{worker=new Worker(url);}
  catch(error){finish('Could not start offline analysis in this browser.');return;}
  worker.onerror=()=>finish('Could not analyze this recording. Try opening the report in a current desktop browser.');
  worker.onmessage=({data})=>{
    if(data.progress){status.textContent=data.progress;return;}
    finish(data.error);
    if(data.error) return;
    importedRecording=data;
    switchRecording('imported');
    status.dataset.state='success';
    const orientationLink=document.createElement('a');
    orientationLink.href=workspace?workspace.url('cell-vibration-simulation','replayOrientation'):'#replayOrientation';
    if(workspace){
      orientationLink.dataset.viewLink='cell-vibration-simulation';
      orientationLink.dataset.viewAnchor='replayOrientation';
    }
    orientationLink.textContent='Set sensor orientation for replay';
    const source=data.data.sourceSheet?file.name+' · sheet '+data.data.sourceSheet:file.name;
    status.replaceChildren(source+' · '+data.data.samples.toLocaleString('en-US')+' samples · '+Number(data.data.fs.toFixed(4))+' Hz · input '+data.data.sourceUnits+' · ',orientationLink);
    workspace?.importReady();
  };
  worker.postMessage({file,units:by('importUnits').value,model});
});
if(workspace) by('recordingSelect').onchange=event=>switchRecording(event.currentTarget.value);
showRecording(['later','rotation'].includes(initialKey)?initialKey:'original');

function mountCfdReplay(){
  const runs=archivedCfdRuns;
  const availability=by('cfdAvailability');
  if(!runs.length){
    availability.textContent='No completed CFD runs are available in this report.';
    return;
  }
  availability.textContent='Replay archived OpenFOAM runs. Scrub to any saved time or play the computed sequence.';
  by('cfdPanel').hidden=false;
  const picker=by('cfdCase'), scrub=by('cfdScrub'), play=by('cfdPlay'), speed=by('cfdSpeed');
  const crossSection=by('cfdCrossSection'), surfacePlot=by('cfdSurfacePlot');
  let run=runs[0], animation=0, startedAt=0, startTime=0;
  const fixed=(number,digits)=>Number(number).toFixed(digits);
  const metric=(number,max=4)=>Number(number).toLocaleString('en-US',{maximumSignificantDigits:max});
  runs.forEach((item,index)=>picker.append(new Option(item.title,String(index))));

  function frameCanvas(canvas){
    const {width,height}=canvas.getBoundingClientRect();
    const ratio=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(width*ratio);
    canvas.height=Math.round(height*ratio);
    const ctx=canvas.getContext('2d');
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.font='11px system-ui';
    ctx.fillStyle='#d8eced';
    return {ctx, left:52, right:width-17, top:30, bottom:height-34, width, height};
  }
  function heading(ctx,x,text){
    ctx.fillStyle='#d8eced';
    ctx.fillText(text,x,17);
  }
  function axes(plot, verticalTicks, toY){
    const {ctx,left,right,top,bottom}=plot;
    const mid=(left+right)/2;
    ctx.strokeStyle='#52727d';
    ctx.beginPath(); ctx.moveTo(left,top); ctx.lineTo(left,bottom); ctx.lineTo(right,bottom); ctx.stroke();
    ctx.fillStyle='#d8eced';
    ctx.textAlign='right';
    for(const [value,label] of verticalTicks) ctx.fillText(label,left-6,toY(value)+3);
    ctx.textAlign='left'; ctx.fillText('0',left,bottom+15);
    ctx.textAlign='right'; ctx.fillText(metric(run.spanMm,5),right,bottom+15);
    ctx.textAlign='center';
    ctx.fillText(run.shape==='circular'?'Radius from well center (mm)':'Distance across well along robot Y (mm)',mid,bottom+29);
    ctx.textAlign='left';
  }
  function draw(){
    if(workspace&&workspace.view!=='fluid-pilots') return;
    const [time, surface, beads]=run.frames[Number(scrub.value)];
    const plot=frameCanvas(crossSection);
    const {ctx,left,right,top,bottom}=plot;
    const x=value=>left+(right-left)*value/run.spanMm;
    const z=value=>bottom-(bottom-top)*value/run.wallMm;
    heading(ctx,left,'Liquid elevation (mm)');
    axes(plot,[[0,'0'],[run.wallMm/2,metric(run.wallMm/2)],[run.wallMm,metric(run.wallMm)]],z);
    ctx.strokeStyle='#52727d';
    ctx.beginPath(); ctx.moveTo(right,top); ctx.lineTo(right,bottom); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(left,bottom);
    surface.forEach((level,i)=>ctx.lineTo(x(run.spanMm*i/(surface.length-1)),z(level)));
    ctx.lineTo(right,bottom); ctx.closePath();
    ctx.fillStyle='#1c6975'; ctx.fill();
    ctx.strokeStyle='#83d8d1'; ctx.stroke();
    ctx.fillStyle='#f79c55';
    ctx.beginPath();
    for(let i=0;i<beads.length;i+=2){
      const px=x(beads[i]),py=z(beads[i+1]);
      ctx.moveTo(px+1.7,py);ctx.arc(px,py,1.7,0,2*Math.PI);
    }
    ctx.fill();

    const detail=frameCanvas(surfacePlot);
    const scale=Math.max(run.surfaceExcursionMm,.000001)*1.12;
    const dz=value=>(detail.top+detail.bottom)/2-(detail.bottom-detail.top)*value/(2*scale);
    heading(detail.ctx,detail.left,'Surface departure from mean fill (mm)');
    axes(detail,[[scale,metric(scale,2)],[0,'0'],[-scale,metric(-scale,2)]],dz);
    detail.ctx.strokeStyle='#52727d'; detail.ctx.setLineDash([3,4]);
    detail.ctx.beginPath(); detail.ctx.moveTo(left,dz(0));detail.ctx.lineTo(right,dz(0));detail.ctx.stroke();
    detail.ctx.setLineDash([]);detail.ctx.strokeStyle='#83d8d1';detail.ctx.lineWidth=1.5;
    detail.ctx.beginPath();
    surface.forEach((level,i)=>{
      const px=x(run.spanMm*i/(surface.length-1)),py=dz(level-run.depthMm);
      if(i===0) detail.ctx.moveTo(px,py); else detail.ctx.lineTo(px,py);
    });
    detail.ctx.stroke();
    by('cfdTime').textContent=fixed(time,3)+' / '+fixed(run.duration,3)+' s';
    scrub.setAttribute('aria-valuetext',fixed(time,3)+' seconds');
  }
  function pause(){
    if(animation) cancelAnimationFrame(animation);
    animation=0;
    play.textContent='Play';
  }
  function selectRun(){
    pause();
    run=runs[Number(picker.value)];
    scrub.max=String(run.frames.length-1);
    scrub.value='0';
    const circular=run.shape==='circular';
    by('cfdForcing').textContent=run.solver+' · '+(circular
      ?run.frequency+' Hz sinusoidal Z input at '+metric(run.appliedPeak)+' m/s² peak after the ramp. The peak is an assumed drive level.'
      :run.source+', '+run.startSeconds+'–'+(run.startSeconds+run.duration)+' s from recorder start. Baseline-corrected Y only, '+metric(run.appliedPeak)+' m/s² peak. The link between this clip and the photographed 20-cycle trial is unverified.');
    const readout=by('cfdMeasurements');
    readout.replaceChildren();
    for(const [label,value] of [
      ['Media and mean depth',metric(run.fillMl)+' mL · '+fixed(run.depthMm,3)+' mm'],
      ['Modeled geometry',circular?'Ø '+metric(run.spanMm*2)+' mm':metric(run.lengthMm,5)+' × '+metric(run.spanMm,5)+' mm'],
      ['Mesh and saved frames',run.cells.join(' × ')+' · '+run.frames.length],
      ['Max. liquid-volume drift',metric(run.volumeDriftPct)+'%'],
      ['Max. surface change from start',metric(run.surfaceChangeMm)+' mm'],
      ['Mean final tracer offset',metric(run.meanFinalTravelMm)+' mm'],
    ]){
      const block=document.createElement('div'), title=document.createElement('dt'), field=document.createElement('dd');
      title.textContent=label;field.textContent=value;block.append(title,field);readout.append(block);
    }
    by('cfdInterpretation').textContent=circular
      ?'Axisymmetric section through one well. The initial surface includes a 0.010 mm disturbance. The 60 Hz stage reference comes from the video. The nearest 6-well .txt targets are 49.1 and 69.2 Hz.'
      :'Two-dimensional Y–Z section. The computation assumes the same flow along the full length of the well. A repeat-cycle band or grid needs longer recorded forcing and a model that can represent variations along both axes.';
    draw();
  }
  function advance(now){
    const time=startTime+(now-startedAt)*Number(speed.value)/1000;
    if(time>=run.duration){
      scrub.value=scrub.max;draw();pause();return;
    }
    let index=Number(scrub.value);
    while(index+1<run.frames.length&&run.frames[index+1][0]<=time) index++;
    if(index!==Number(scrub.value)){
      scrub.value=String(index);draw();
    }
    animation=requestAnimationFrame(advance);
  }
  picker.onchange=selectRun;
  scrub.oninput=()=>{pause();draw();};
  speed.onchange=()=>{if(animation){startedAt=performance.now();startTime=run.frames[Number(scrub.value)][0];}};
  play.onclick=()=>{
    if(animation){pause();return;}
    if(scrub.value===scrub.max){scrub.value='0';draw();}
    startedAt=performance.now();
    startTime=run.frames[Number(scrub.value)][0];
    play.textContent='Pause';
    animation=requestAnimationFrame(advance);
  };
  by('cfdReset').onclick=()=>{pause();scrub.value='0';draw();};
  const observer=new ResizeObserver(draw);
  observer.observe(crossSection);
  const routeChanged=()=>workspace.view==='fluid-pilots'?draw():pause();
  if(workspace) document.addEventListener('incv6:route',routeChanged);
  selectRun();
  return ()=>{
    pause();
    observer.disconnect();
    document.removeEventListener('incv6:route',routeChanged);
  };
}

