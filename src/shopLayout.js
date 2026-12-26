// Lokale Spielmasse in Metern. +Z zeigt zur Glasfront, −X zur Kasse.
// Die hintere Flucht springt an der Gebäudeecke und bei der Bakery zurück.
function bay(left,right,back,front,h,base=0) {
  return {left,right,back,front,h,base,x:(left+right)/2,z:(back+front)/2,w:right-left,d:front-back}
}

const flowers=bay(1.28,2.7,-1.53,-.17,1.68)
const counter=bay(-7.55,-6.67,-3.9,-.46,1.05)
export const layout={
  counter,
  tobacco:bay(-9,-8.65,-5.25,-.18,3.54),
  sweets:bay(counter.right,-5.25,-.74,-.15,1.52),
  sink:bay(-8.65,-6.93,-5.97,-5.28,3.54),
  oven:bay(-6.93,-6.13,-5.97,-5.28,2.36),
  trolley:bay(-6.07,-5.56,-5.19,-4.57,.96),
  displays:[
    bay(-7.36,-6.74,-1.05,-.58,1.72,counter.h),
    bay(-7.04,-6.75,-1.45,-1.1,1.27,counter.h),
    bay(-7.47,-7.19,-2.01,-1.55,1.46,counter.h),
    bay(-7.19,-6.7,-2.86,-2.15,1.54,counter.h),
    bay(-7.43,-6.7,-3.74,-2.86,1.76,counter.h)
  ],
  lamps:[-1.13,-2.18,-3.23].map(z=>bay(counter.x-.28,counter.x+.28,z-.28,z+.28,2.79,2.22)),
  coolers:bay(-6.13,-1.42,-6.31,-5.5,3.54),
  islands:[bay(-2.54,-1.27,-3.56,-2.4,1.69),bay(-5.03,-3.76,-3.56,-2.4,1.69)],
  window:bay(-5.25,-2.97,-.74,-.15,1.57),
  ice:bay(-2.97,-1.97,-.89,-.16,.94),
  fruit:bay(-1.97,-1.26,-.9,-.16,1.35),
  coffee:bay(-1.42,-.18,-7.05,-6.22,3.54),
  bakery:bay(-.18,1.76,-7.05,-6.22,3.54),
  press:bay(2.22,2.7,-7.05,-2.85,3.54),
  flowers,
  buckets:bay(flowers.left,1.76,flowers.back,flowers.front,.65),
  plants:bay(1.76,2.21,flowers.back,flowers.front,1.25),
  tallPlants:bay(2.21,flowers.right,flowers.back,flowers.front,flowers.h),
  stand:bay(.46,.93,-4.34,-3.56,1.28),
  showcase:bay(.93,1.84,-4.34,-3.56,1.08),
  baskets:bay(1.84,2.2,-4.17,-3.66,.61),
  table:bay(.72,1.56,-5.28,-4.44,1.18),
  stock:bay(3.17,3.8,-2.85,-1.53,2.35),
  // Sammelkörper für die Unterkante der Rippen und Traversen.
  roof:[bay(-9,2.7,-5.97,-.17,3.55,3.31),bay(-1.42,2.7,-7.05,-5.97,3.55,3.31)],
  tracks:[-1.1,-4.92].map(z=>bay(-8.9,2.44,z-.1,z+.1,3.37,2.99)),
  vents:[-5.37,-1.45].map(x=>bay(x-.55,x+.55,-3.45,-2.35,3.52,3.03)),
  walls:[
    bay(-9,-6.13,-6.07,-5.97,3.55),
    bay(-1.48,-1.42,-7.05,-6.31,3.55),
    bay(-1.42,2.7,-7.16,-7.05,3.55),
    bay(1.76,2.22,-7.05,-6.22,3.55),
    bay(2.7,3.8,-2.85,-1.53,3.55,2.35),
    bay(3.8,3.87,-2.85,-1.53,2.35),
    bay(2.7,3.8,-1.53,-.16,3.55),
    bay(2.7,3.8,-7.05,-2.85,3.55)
  ]
}

export function shopColliders(world) {
  for(const [name,part] of Object.entries(layout)) {
    if(name==='flowers') continue // Die Stufen haben unterschiedliche Höhen.
    for(const {x,z,w,d,h,base} of [part].flat()) world.box(x,z,w,d,h,base)
  }
}
