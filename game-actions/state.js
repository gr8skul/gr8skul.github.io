'use strict';

// Canvas and HUD references
const canvas=document.querySelector('#field'), ctx=canvas.getContext('2d');
const gameShell=document.querySelector('#gameShell'),fullscreenToggle=document.querySelector('#fullscreenToggle');
const hudFx=document.createElement('canvas'),hudFxCtx=hudFx.getContext('2d');hudFx.id='hudFx';gameShell.appendChild(hudFx);
let hudBolts=[];

// Game dimensions, health limits, and timing
let W=960;
const H=540,TURN=Math.PI/3,SPRITE_SCALE=.215,MAX_LIFE=8,MAX_CREATIVITY=8,ROBOT_MAX_HITS=30,SPIDER_MAX_HITS=3,GOBLIN_MAX_HITS=ROBOT_MAX_HITS,BASE_SHEET_NOTE_COUNT=8,SHEET_PAGE_SIZE=8,GOBLIN_EAT_MS=12000,ENEMY_RESPAWN_MS=10000;

// Shared game state and note types
const hero={x:W/2,y:H/2,dx:0,dy:1,yaw:0,phase:0,frame:0};
const keys=new Set(), notes=[];
const joystickMove={x:0,y:0};
let mouseTarget=null,mouseMoveHeld=false,mouseLeftHeld=false,mouseFirePoint=null,mouseHoldTimer=0,mouseAutoFiring=false,fireLocked=false;
const frameWidth=362, frameHeight=724;
const noteTypes=[
 {name:'whole note',glyph:'𝅝',interval:1000,size:4},
 {name:'half note',glyph:'𝅗𝅥',interval:500,size:3.2},
 {name:'quarter note',glyph:'♩',interval:250,size:2.5},
 {name:'eighth note',glyph:'♪',interval:125,size:1.7},
 {name:'sixteenth note',glyph:'𝅘𝅥𝅯',interval:62,size:1}
];
let ground,last=0,lastShot=0,fireHeld=false,fireTimer=0,currentNote=0,lastFireInput=0;
let spiders=[],spiderBursts=[],nextSpiderId=1;
let life=MAX_LIFE,creativity=MAX_CREATIVITY,hurtUntil=0,whiteFlashUntil=0,nextDamageAt=0,playerDead=false,playerDeathAt=0,playerDeathCause='contact',playerFragments=[],playerConsumed=false,playerSmoke=[],playerShirt=null;
let robot=null,robotRespawnAt=0,robotBurst=null,robotBolts=[],firePace=0,nextAllowedShotAt=0;
let freePlay=true,roundNumber=1,sheetNoteCount=BASE_SHEET_NOTE_COUNT,goblinRespawnAt=0,roundWon=false;
let currentSheetPage=0,sheetFlipStartedAt=0,goblinRewoundPage=false;
let roundClearEffects=[],roundClearConfetti=[],collectionStartedAt=0;
let gameActive=false, pausedAt=null, pausedDuration=0;
function gameNow(realNow=performance.now()){
 return (pausedAt ?? realNow)-pausedDuration;
}
const score={Notes:0,Spiders:0,Robots:0,Goblins:0,Clouds:0,Staves:0,Rockstar:0,GuidedLessons:0,UnguidedLessons:0};
const actionPoints={Notes:150,Spiders:15,Robots:25,Goblins:100,Clouds:300,Staves:1000,Rockstar:2000,GuidedLessons:2000,UnguidedLessons:3000};
const trophyPoints={record:30,book:50,computer:200};
const trophyCounts={computer:0,book:0,record:0};
const trophyTallyIds={computer:'tallyGoblins',book:'tallyRobots',record:'tallySpiders'};
const trophyKinds=Object.keys(trophyTallyIds);
const C_MAJOR_SCALE=['C4','D4','E4','F4','G4','A4','B4','C5'];
const C_MAJOR_TONES=['C','D','E','F','G','A','B'];
const STAFF_PITCHES=[1,2,3,4,5,6].flatMap(octave=>C_MAJOR_TONES.map(tone=>tone+octave));
const STAFF_BOTTOM=184, STAFF_STEP=6.5, STAFF_HIT_MARGIN=STAFF_STEP*.75;
let sheetNotes=Array(sheetNoteCount).fill(false),goblin=null,goblinBurst=null,goblinFarts=[],goblinEatenNotes=[],fartClouds=[];
let goblinEatCount=0, notesPlacedThisRound=0;
