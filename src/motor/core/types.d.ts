export interface PluginManifest {
  id:string; version:string; engineVersion:string; dependencies:string[];
  capabilities:string[]; defaultSeed?:number|null;
}
export type GameInput = {tipo:'tecla';tecla:string}|{tipo:'puntero';x:number;y:number};
export interface Game<S> {estado(): S; paso():void}
export interface Check {id:string;pasa:boolean;bloqueante:boolean;esperado:unknown;medido:unknown}
export interface GamePlugin<Spec,State> {
  manifest:PluginManifest; nombre:string; esquema:object;
  validar(spec:Spec):Check[];
  crear(spec:Spec,deps:{planck?:unknown}):Game<State>;
  bot(state:State,spec:Spec):{tecla:string}|{clic:{x:number;y:number}}|null;
  entrada(game:Game<State>,input:GameInput):void;
  verificar(spec:Spec,state:State):Check[];
  dibujar(ctx:CanvasRenderingContext2D,state:State,spec:Spec,util:object):void;
}
