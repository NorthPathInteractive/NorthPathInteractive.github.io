export const width = 16, height = 11, tile = 21;
export const directions = {up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
export const rooms = [
  {name:'The Hollow', root:55, colors:['#142727','#1b3431','#3a5050','#68867c','#549d88'], exits:[[15,5,1,1,5]], objects:[[3,3,'pillar'],[12,3,'pillar'],[3,8,'chest'],[12,8,'lamp']], enemies:[[11,6,'moth']]},
  {name:'Spore Garden', root:49, colors:['#222c24','#303c2a','#43513a','#829166','#b9c86e'], exits:[[0,5,0,14,5],[15,5,2,1,5],[8,0,3,8,9,true]], objects:[[3,3,'cap'],[4,3,'cap'],[12,7,'cap'],[11,8,'cap'],[8,1,'rune']], enemies:[[10,5,'moth']]},
  {name:'Glass Ossuary', root:41.2, colors:['#242339','#342e48','#494266','#8d86ae','#b29be9'], exits:[[0,5,1,14,5]], objects:[[4,3,'crystal'],[5,8,'crystal'],[11,2,'crystal'],[12,8,'crystal'],[13,5,'altar']], enemies:[[10,5,'warden']]},
  {name:'The Quiet Vein', root:65.4, colors:['#30242c','#3d2b39','#674b53','#aa8276','#ffc895'], exits:[[8,10,1,8,1]], objects:[[3,3,'crystal'],[12,3,'crystal'],[7,5,'relic'],[9,5,'lamp']], enemies:[]},
];
export const foes = {
  moth:{name:'Velvet Moth',hp:3,windup:1450},
  warden:{name:'Glass Warden',hp:6,windup:1600},
};
export const blocked = new Set(['pillar','cap','chest','lamp','crystal','altar','relic']);
