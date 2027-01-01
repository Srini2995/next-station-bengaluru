import { Group, Mesh } from 'three';
import places from '@/content/landmarks.json';
import type { BufferGeometry } from 'three';
import { Solid, solidMaterial, solidShadow } from '../solid';
import type { Terrain } from '../terrain';
import { nrityagram, wonderla } from './away';
import { holyTrinity, infantJesus, stAndrews, stMarks } from './churches';
import { basilica, bigBanyan, glassHouse, krMarket } from './gardens';
import { airport, chinnaswamy, kanteerava, planetarium, ubCity, worldTradeCenter } from './modern';
import {
  airBase,
  chowdiahHall,
  devanahalliFort,
  dharmaraya,
  doddaGanesha,
  ghatiSubramanya,
  jamiaMasjid,
  kalakshetra,
  koteVenkataramana,
  lokBhavan,
  lotusHall,
  mahaBodhi,
  mayoHall,
  militaryMemorial,
  ragigudda,
  ranganathaswamy,
  shivoham,
  terminal,
} from './more';
import {
  bangalorePalace,
  bangaloreFort,
  kempegowdaStatue,
  kempegowdaTower,
  tipuPalace,
} from './royal';
import { centralLibrary, highCourt, iisc, townHall, vidhanaSoudha, vikasaSoudha } from './state';
import {
  begurTemple,
  bhogaNandeeshwara,
  bullTemple,
  gaviGangadhareshwara,
  iskcon,
  someshwara,
  yogaNandeeshwara,
} from './temples';

const models: Record<string, () => BufferGeometry> = {
  'vidhana-soudha': vidhanaSoudha,
  'vikasa-soudha': vikasaSoudha,
  'high-court': highCourt,
  'bangalore-palace': bangalorePalace,
  'world-trade-center': worldTradeCenter,
  'chinnaswamy-stadium': chinnaswamy,
  'iskcon-temple': iskcon,
  lalbagh: glassHouse,
  'st-marys-basilica': basilica,
  'tipu-palace': tipuPalace,
  'bangalore-fort': bangaloreFort,
  'central-library': centralLibrary,
  planetarium,
  'ub-city': ubCity,
  'town-hall': townHall,
  'bull-temple': bullTemple,
  'someshwara-temple': someshwara,
  'gavi-gangadhareshwara': gaviGangadhareshwara,
  iisc,
  'kr-market': krMarket,
  'begur-temple': begurTemple,
  'kempegowda-tower': kempegowdaTower,
  'kempegowda-tower-halasuru': kempegowdaTower,
  'kempegowda-tower-mekhri': kempegowdaTower,
  'kempegowda-tower-gavipura': kempegowdaTower,
  'statue-of-prosperity': kempegowdaStatue,
  airport,
  'kanteerava-stadium': kanteerava,
  'big-banyan': bigBanyan,
  'nandi-hills': yogaNandeeshwara,
  'bhoga-nandeeshwara': bhogaNandeeshwara,
  'chowdiah-hall': chowdiahHall,
  'jamia-masjid': jamiaMasjid,
  'st-marks-cathedral': stMarks,
  'holy-trinity-church': holyTrinity,
  'st-andrews-church': stAndrews,
  'infant-jesus-church': infantJesus,
  'dharmaraya-temple': dharmaraya,
  'kote-venkataramana': koteVenkataramana,
  ranganathaswamy,
  ragigudda,
  'ghati-subramanya': ghatiSubramanya,
  'dodda-ganesha': doddaGanesha,
  shivoham,
  'maha-bodhi': mahaBodhi,
  'art-of-living': lotusHall,
  'mayo-hall': mayoHall,
  'lok-bhavan': lokBhavan,
  smvt: terminal,
  'ravindra-kalakshetra': kalakshetra,
  'devanahalli-fort': devanahalliFort,
  'military-memorial': militaryMemorial,
  'yelahanka-air-base': airBase,
  nrityagram,
  wonderla,
};

/** These have a level floor, so they stand on the highest corner, on a base that hides the slope. */
const LEVEL = new Set([
  'kanteerava-stadium',
  'chinnaswamy-stadium',
  'nandi-hills',
  'bhoga-nandeeshwara',
  'someshwara-temple',
  'begur-temple',
  'bull-temple',
]);

/** Spread out on sloping land, with deep foundations. They stand near the top of the slope. */
const SLOPE = new Set(['wonderla', 'nrityagram']);

/** Models drawn by hand in code, each on its real spot, at its real size and turned the right way. */
export class Landmarks {
  readonly group = new Group();
  private readonly material = solidMaterial();
  private readonly waiting = [...places];

  constructor(private readonly terrain: Terrain) {}

  /** Builds one model per call, so that the page never stops for long. Returns false when all are done. */
  next(x: number, z: number) {
    if (this.waiting.length === 0) return false;
    let best = 0;
    const far = (i: number) => Math.hypot(this.waiting[i]!.at[0]! - x, this.waiting[i]!.at[1]! - z);
    for (let i = 1; i < this.waiting.length; i += 1) if (far(i) < far(best)) best = i;
    const [place] = this.waiting.splice(best, 1);
    const make = models[place!.id];
    if (make) {
      const mesh = new Mesh(make(), this.material);
      const [px, pz] = place!.at as [number, number];
      // Stand on the lowest corner, so that nothing floats on a slope.
      const r = Math.min(40, Math.max(...place!.size) / 2);
      const heights = [
        [0, 0],
        [r, r],
        [-r, r],
        [r, -r],
        [-r, -r],
      ].map(([a, b]) => this.terrain.height(px + a!, pz + b!));
      const low = Math.min(...heights);
      const level = LEVEL.has(place!.id);
      const high = Math.max(...heights);
      const ground = level ? high : SLOPE.has(place!.id) ? low + (high - low) * 0.7 : low;
      mesh.position.set(px, ground - 0.1, pz);
      if (level && !place!.id.endsWith('stadium')) {
        const drop = ground - low + 3;
        const [w, d] = place!.size as [number, number];
        const base = new Mesh(
          new Solid()
            .ink('#9b917f')
            .box(0, -drop, 0, w + 3, drop + 0.05, d + 3)
            .geometry(),
          this.material,
        );
        base.userData.shadow = solidShadow;
        mesh.add(base);
      }
      mesh.rotation.y = (-place!.turn * Math.PI) / 180;
      mesh.userData.shadow = solidShadow;
      mesh.name = place!.id;
      this.group.add(mesh);
    }
    return true;
  }
}
