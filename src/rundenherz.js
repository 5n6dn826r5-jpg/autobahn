// Zustände des Streckenherzens (Referenz aus dem Streckenboni-Auftrag V2, unverändert übernommen)
export class Rundenherz {
 #phase='fahrt'
 #herz='frei'
 #gefunden=false
 constructor({soloErlaubt=false,zweiteChanceBeimStart=false}={}){
  if(!soloErlaubt||zweiteChanceBeimStart)this.#herz='gesperrt'
 }
 get phase(){return this.#phase}
 get status(){return this.#herz}
 get werbungSperren(){return this.#gefunden}
 get darfErscheinen(){return this.#phase==='fahrt'&&this.#herz==='frei'}
 sammeln(){
  if(!this.darfErscheinen)return false
  this.#gefunden=true
  this.#herz='bereit'
  return true
 }
 // Nur nach bestätigtem tödlichem Treffer aufrufen.
 crash(){
  if(this.#phase!=='fahrt')return false
  this.#phase=this.#herz==='bereit'?'auswahl':'ende'
  return true
 }
 einsetzen(){
  if(this.#phase!=='auswahl'||this.#herz!=='bereit')return false
  this.#herz='verbraucht'
  this.#phase='fahrt'
  return true
 }
 beenden(){
  if(this.#herz==='bereit')this.#herz='verfallen'
  this.#phase='ende'
 }
}
