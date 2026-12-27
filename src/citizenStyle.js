// Die Modellwahl gilt auch vor dem Laden der GLB und nach einem Sitzwechsel.
// Lenker tragen im Sitz keine Taschen.
const driverStyles=[5,4,3,10,0,9,6,8,3,4,8,0]

export function citizenStyle(id) {
  return driverStyles[id-20]??id%12
}
