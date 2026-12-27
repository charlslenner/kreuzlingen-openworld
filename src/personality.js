import { MELEE } from './config.js'
import { citizenStyle } from './citizenStyle.js'

// Die Zuteilung folgt den dauerhaften Personen-IDs in pedestrians.js.
// Insbesondere hängt sie weder vom Fahrzeug noch vom geladenen GLB ab.
const types={F:'fearful',V:'cautious',S:'confident',A:'aggressive'}
const walkers='SFVASVFSFVSAFSVFSVSF'
const drivers='SAVFSVSFASVS'

function profile(key,index,voice,legs=false) {
  const type=types[key],base=MELEE[type]
  // Die ersten 33 Profile bleiben bei einer Erweiterung unverändert.
  const slot=index<33?index:index+.5
  const vary=k=>((slot*k+7*k)%33-16)/16
  return Object.freeze({
    type,index,voice,legs,
    fear:base.fear+7*vary(5),
    temper:base.temper+8*vary(13),
    courage:base.courage+6*vary(17),
    aggression:base.aggression+8*vary(19),
    reaction:base.reaction+.055*vary(7),
    stamina:base.stamina+7*vary(23)
  })
}

export const personalities=Object.freeze({
  lady:profile('V',30,'female'),
  employee:profile('S',31,'male'),
  rider:profile('A',32,'male',true),
  // scripts/passanten.py ordnet den ungeraden Modellnummern Frauen zu.
  citizens:Object.freeze(Array.from(walkers+drivers,(key,id)=>
    profile(key,id<30?id:id+3,citizenStyle(id)%2?'female':'male',key==='A' || key==='S' && id%3!==0)))
})
