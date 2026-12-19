export type Lang = 'zh' | 'en';
export type QualityLevel = 'high' | 'medium' | 'low';

export interface BilingualText {
  zh: string;
  en: string;
}

export interface StationModuleSpec {
  id: string;
  code: string;
  name: BilingualText;
  shortName: BilingualText;
  subtitle: BilingualText;
  /** Explicitly labeled canon lore from The Wandering Earth films */
  canonNote: BilingualText;
  /** Explicitly labeled speculative engineering design parameters */
  engineeringNote: BilingualText;
  metrics: {
    label: BilingualText;
    value: string;
    kind: 'canon' | 'spec';
  }[];
  /** Longitudinal CAD explosion displacement along station Z spine */
  explodeOffset: [number, number, number];
  /** Local 3D anchor inside the module group for tracked CAD callout */
  anchorLocal: [number, number, number];
  /** Ideal camera offset relative to module world position */
  inspectCamOffset: [number, number, number];
}

export interface InspectionPreset {
  id: string;
  key: string;
  label: BilingualText;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export interface PrologueAct {
  index: number;
  startSec: number;
  endSec: number;
  title: BilingualText;
  caption: BilingualText;
}

export const PROLOGUE_ACTS: PrologueAct[] = [
  {
    index: 1,
    startSec: 0,
    endSec: 6,
    title: { zh: '第一幕 · 深空苏醒', en: 'ACT I · AWAKENING IN THE VOID' },
    caption: { zh: '恒星光芒掠过金箔隔热膜与钛合金装甲表面', en: 'Starlight grazes gold MLI blankets and machined titanium plating' },
  },
  {
    index: 2,
    startSec: 6,
    endSec: 15,
    title: { zh: '第二幕 · 巨构显现', en: 'ACT II · THE MEGASTRUCTURE EMERGES' },
    caption: { zh: '穿过中央主轴空间桁架，展现双反向旋转重力环与掠过穿梭机', en: 'Gliding through the axial truss to reveal counter-rotating gravity rings' },
  },
  {
    index: 3,
    startSec: 15,
    endSec: 25,
    title: { zh: '第三幕 · 木星降临', en: 'ACT III · JUPITER RISING' },
    caption: { zh: '庞大木星风暴云带与大红斑升起，空间站在行星尺度下显得无比渺小', en: 'Jupiter and the Great Red Spot loom behind the solitary megastructure' },
  },
  {
    index: 4,
    startSec: 25,
    endSec: 35,
    title: { zh: '第四幕 · 人类工程奇迹', en: 'ACT IV · MONUMENT OF ENGINEERING' },
    caption: { zh: '掠过深蓝单晶硅光伏阵列、离心居住甲板与 MOSS 550W 光学核心', en: 'Skimming photovoltaic arrays, habitat decks, and the MOSS optical core' },
  },
  {
    index: 5,
    startSec: 35,
    endSec: 45,
    title: { zh: '第五幕 · 孤独的领航员', en: 'ACT V · THE LONELY NAVIGATOR' },
    caption: { zh: '恒星逆光勾勒桁架边缘，人类最后的深空灯塔静默旋转', en: 'Backlit silhouette before Jupiter — humanity’s final orbital beacon' },
  },
];

export const INSPECTION_PRESETS: InspectionPreset[] = [
  {
    id: 'hero',
    key: '1',
    label: { zh: '巨构纵深', en: 'Hero Vista' },
    position: [16, 6, 22],
    target: [-2, -1, -4],
    fov: 45,
  },
  {
    id: 'overview',
    key: '2',
    label: { zh: '空间站全景', en: 'Full Overview' },
    position: [44, 13.5, 52],
    target: [-4.5, -1.5, -2.0],
    fov: 31,
  },
  {
    id: 'moss',
    key: '3',
    label: { zh: 'MOSS 核心舱', en: 'MOSS Core' },
    position: [10.4, 4.0, 27.6],
    target: [0.0, 0.5, 16.4],
    fov: 28,
  },
  {
    id: 'solar',
    key: '4',
    label: { zh: '太阳能阵列', en: 'Solar Array' },
    position: [28, 15.5, 0.0],
    target: [5.0, 2.2, -10.5],
    fov: 30,
  },
  {
    id: 'grs',
    key: '5',
    label: { zh: '木星大红斑', en: 'Great Red Spot' },
    position: [38, -8, 34],
    target: [-32, -8, -62],
    fov: 28,
  },
  {
    id: 'macro',
    key: '6',
    label: { zh: '装甲与金箔', en: 'Armor & MLI' },
    position: [16.8, 6.2, -11.4],
    target: [0.3, 0.8, -17.6],
    fov: 26,
  },
  {
    id: 'earth',
    key: '7',
    label: { zh: '流浪地球', en: 'Wandering Earth' },
    position: [-196.5, -3.0, -68.9],
    target: [-223.5, -16.2, -113.2],
    fov: 35,
  },
];

export const STATION_MODULES: StationModuleSpec[] = [
  {
    id: 'forwardCommand',
    code: 'NISS-01',
    name: { zh: '中央指挥舱与 MOSS 核心', en: 'Command Module & MOSS Core' },
    shortName: { zh: '指挥舱 · MOSS', en: 'MOSS Core' },
    subtitle: { zh: '领航指令中枢 / 光学量子核心', en: 'FORWARD COMMAND & QUANTUM AI CORE' },
    canonNote: {
      zh: '《流浪地球》系列中为领航员号提供全球导航、预警与通讯统筹，由量子计算机 550W（MOSS）接管底层运行逻辑。',
      en: 'In The Wandering Earth canon, serves as the global navigation, early-warning, and communications nexus governed by the 550W (MOSS) quantum AI core.',
    },
    engineeringNote: {
      zh: '工程推演采用多层倒角钛合金装甲鼻锥、12 片机械虹膜光圈、陶瓷微陨石护盾与背部双轴抛物面高增益天线阵。',
      en: 'Speculative design incorporates chamfered titanium Whipple armor, a 12-blade mechanical aperture housing, silica ceramic shielding, and a gimbaled high-gain parabolic dish.',
    },
    metrics: [
      { label: { zh: '核心人工智能', en: 'Primary AI Core' }, value: 'MOSS / 550W', kind: 'canon' },
      { label: { zh: '装甲壳体材料', en: 'Hull Alloy' }, value: 'Ti-6Al-4V / SiO₂', kind: 'spec' },
      { label: { zh: '前端气闸端口', en: 'Forward EVA Hatch' }, value: '2 × APAS-95', kind: 'spec' },
    ],
    explodeOffset: [0, 0, 13.5],
    anchorLocal: [0, 3.6, 2.2],
    inspectCamOffset: [9.5, 4.2, 10.5],
  },
  {
    id: 'outerCentrifuge',
    code: 'NISS-02',
    name: { zh: '外层离心重力居住环', en: 'Outer Centrifuge Habitat Ring' },
    shortName: { zh: '外层居住环', en: 'Outer Ring' },
    subtitle: { zh: '主旋转人工重力居住甲板', en: 'PRIMARY ROTATING GRAVITY RING' },
    canonNote: {
      zh: '空间站通过大型旋转环形舱产生离心模拟重力，使长期驻站航天员能够在近似 1G 环境下生活与工作。',
      en: 'Generates continuous centrifugal artificial gravity so multi-decade station crews can live and work without microgravity degeneration.',
    },
    engineeringNote: {
      zh: '推演设计为 24 扇区模块化装甲环（名义直径 1,000 m，转速 ~1.32 RPM 实现 ~0.98 G），经 6 组双桁架径向电梯廊道与零重力轴心连接。',
      en: 'Engineered as a 24-sector armored torus (1,000 m nominal diameter at ~1.32 RPM for ~0.98 G), linked to the zero-G core via 6 dual-truss radial elevator spokes.',
    },
    metrics: [
      { label: { zh: '结构构型', en: 'Configuration' }, value: '1,000 m / 24-Sector', kind: 'spec' },
      { label: { zh: '模拟离心重力', en: 'Centrifugal Gravity' }, value: '0.98 G (CW)', kind: 'canon' },
      { label: { zh: '径向电梯廊道', en: 'Radial Elevators' }, value: '6 Dual-Truss Shafts', kind: 'spec' },
    ],
    explodeOffset: [0, 0, 7.2],
    anchorLocal: [0, 14.8, 0],
    inspectCamOffset: [22, 8.5, 15],
  },
  {
    id: 'innerArkRing',
    code: 'NISS-03',
    name: { zh: '内层对转休眠与火种环', en: 'Inner Counter-Rotating Ark Ring' },
    shortName: { zh: '内层火种环', en: 'Inner Ark Ring' },
    subtitle: { zh: '反向旋转低温休眠与文明备份库', en: 'COUNTER-ROTATING CRYO & SPARK VAULT' },
    canonNote: {
      zh: '承担航天员轮班深度休眠以及“火种计划”——冷藏 30 万颗人类受精卵、全球动植物 DNA 与人类文明数字档案。',
      en: 'Houses long-duration crew hibernation chambers and the Spark Plan archive: 300,000 frozen human embryos, global DNA banks, and civilization records.',
    },
    engineeringNote: {
      zh: '推演采用与外环相反方向旋转（CCW）以抵消整站净陀螺角动量，由 18 组装甲低温库舱与 6 组液氮循环径向管廊组成。',
      en: 'Counter-rotates (CCW) against the outer habitat wheel to cancel net gyroscopic angular momentum across 18 armored cryo vaults and 6 radial nitrogen conduits.',
    },
    metrics: [
      { label: { zh: '火种胚胎备份', en: 'Spark Embryo Archive' }, value: '300,000 Units', kind: 'canon' },
      { label: { zh: '旋转平衡方式', en: 'Torque Cancellation' }, value: 'Counter-Rot (CCW)', kind: 'spec' },
      { label: { zh: '低温维持温区', en: 'Cryo Vault Temp' }, value: '77 K (-196 °C)', kind: 'spec' },
    ],
    explodeOffset: [0, 0, 2.4],
    anchorLocal: [0, 9.2, 0],
    inspectCamOffset: [16, 6.2, 11.5],
  },
  {
    id: 'centralSpine',
    code: 'NISS-04',
    name: { zh: '中央主轴与承重空间桁架', en: 'Central Spine & Primary Truss' },
    shortName: { zh: '中央主轴', en: 'Axial Spine' },
    subtitle: { zh: '贯穿全站零重力承力骨架与管线廊道', en: 'AXIAL ZERO-G SPINE & STRUCTURAL TRUSS' },
    canonNote: {
      zh: '作为领航员号非旋转主骨架，连接前部控制舱、中段旋转轴承与尾部动力系统，维持深空观测与飞船对接稳定性。',
      en: 'Non-rotating structural backbone linking the forward command module, central gravity ring bearings, and aft propulsion complex.',
    },
    engineeringNote: {
      zh: '推演为 24 跨钛合金开放式交叉桁架、增压零重力中央通廊、外部弯曲低温输运管束与电磁扭矩稳定磁悬浮环。',
      en: 'Modeled with a 24-bay open X-braced titanium space truss, pressurized zero-G transfer cylinder, curved external cryo-conduits, and magnetic torque-stabilizer rings.',
    },
    metrics: [
      { label: { zh: '名义总长', en: 'Nominal Axial Length' }, value: '2,480 m', kind: 'spec' },
      { label: { zh: '主桁架跨数', en: 'Primary Truss Bays' }, value: '24 X-Braced Bays', kind: 'spec' },
      { label: { zh: '轨道基准位置', en: 'Escort Stationkeeping' }, value: '100,000 km Ahead', kind: 'canon' },
    ],
    explodeOffset: [0, 0, 0],
    anchorLocal: [0, -2.8, 1.5],
    inspectCamOffset: [17, -4.5, 13],
  },
  {
    id: 'dockingHub',
    code: 'NISS-05',
    name: { zh: '四向飞船对接枢纽与维修平台', en: 'Cruciform Docking & EVA Platform' },
    shortName: { zh: '对接枢纽', en: 'Docking Hub' },
    subtitle: { zh: '轨道穿梭机泊位与舱外作业甲板', en: 'ORBITAL SHUTTLE DOCKING & MAINTENANCE HUB' },
    canonNote: {
      zh: '负责与地面往返运输飞船、太空电梯中转舱及紧急返回舱对接，承担人员换班与重型物资补给。',
      en: 'Interfaces with orbital transport shuttles, space-elevator transfer vehicles, and emergency return capsules for crew rotation and resupply.',
    },
    engineeringNote: {
      zh: '推演配备四向 APAS 对接花瓣环、外置抗碰撞三角阻尼桁架、外部舱外维修栅格平台与已对接载人返回舱。',
      en: 'Features four orthogonal APAS petal docking collars, external shock-damped truss gussets, EVA grating walkways, and a docked crew return capsule.',
    },
    metrics: [
      { label: { zh: '气密对接口', en: 'Pressurized Ports' }, value: '4 × APAS Collars', kind: 'spec' },
      { label: { zh: '伴飞保障编队', en: 'Support Fleet' }, value: '3 Orbital Shuttles', kind: 'spec' },
      { label: { zh: '外部作业甲板', en: 'EVA Work Deck' }, value: 'Port / Stbd Railings', kind: 'spec' },
    ],
    explodeOffset: [0, 0, -3.2],
    anchorLocal: [6.8, 2.2, 0],
    inspectCamOffset: [17, 6.2, 8.5],
  },
  {
    id: 'solarArrays',
    code: 'NISS-06',
    name: { zh: '深蓝单晶硅太阳能电池阵列', en: 'Photovoltaic Solar Wing Arrays' },
    shortName: { zh: '太阳翼阵', en: 'Solar Wings' },
    subtitle: { zh: '双轴万向追踪巨型能源翼阵', en: 'GIMBALED DEEP-COBALT SOLAR WINGS' },
    canonNote: {
      zh: '在太阳系内巡航阶段配合核聚变主堆芯为空间站维生系统、重力环驱动与量子阵列提供持续电力。',
      en: 'Supplements primary fusion reactors during inner and mid solar-system transit to power life support, ring drives, and quantum servers.',
    },
    engineeringNote: {
      zh: '推演为 4 对 8 翼折展式桁架太阳帆板，覆盖高效率深钴蓝单晶硅电池片与铜金汇流母线，具备防高能辐射偏航收纳关节。',
      en: 'Engineered as 4 pairs (8 wings) of folding-truss solar blankets with deep cobalt monocrystalline silicon cells, copper busbars, and rotary alpha gimbals.',
    },
    metrics: [
      { label: { zh: '阵列配置', en: 'Wing Configuration' }, value: '8 Articulated Wings', kind: 'spec' },
      { label: { zh: '名义总翼展', en: 'Nominal Wingspan' }, value: '1,380 m', kind: 'spec' },
      { label: { zh: '光伏基底', en: 'Cell Architecture' }, value: 'Multi-Junction Si', kind: 'spec' },
    ],
    explodeOffset: [0, 0, -6.8],
    anchorLocal: [17.8, 5.4, 0],
    inspectCamOffset: [24, 12, 10],
  },
  {
    id: 'fuelVault',
    code: 'NISS-07',
    name: { zh: '金色隔热膜低温燃料与设备舱', en: 'Gold MLI Cryo Fuel & Equipment Vault' },
    shortName: { zh: '低温燃料舱', en: 'Fuel Vault' },
    subtitle: { zh: '30 万吨重聚变燃料储存集群', en: '300,000-TON KAPTON MLI PROPELLANT VAULT' },
    canonNote: {
      zh: '空间站储备高达 30 万吨重聚变燃料，在木星洛希极限危机中成为点燃木星大气挽救地球的最后火种。',
      en: 'Stores 300,000 metric tons of heavy fusion propellant—the final reserve used to ignite Jupiter’s hydrogen atmosphere during the Roche Limit crisis.',
    },
    engineeringNote: {
      zh: '推演由 12 组褶皱金色聚酰亚胺（Kapton MLI）绝热低温球罐、6 组钛合金柱形辅助储罐、弯曲压力汇管与六边形外防护笼构成。',
      en: 'Constructed from 12 faceted gold Kapton MLI cryogenic spheres, 6 titanium reserve cylinders, curved high-pressure manifolds, and a hexagonal exo-truss cage.',
    },
    metrics: [
      { label: { zh: '重聚变燃料储备', en: 'Fusion Fuel Reserve' }, value: '300,000 Tons', kind: 'canon' },
      { label: { zh: '多层绝热隔热膜', en: 'Thermal Insulation' }, value: 'Gold Kapton MLI', kind: 'spec' },
      { label: { zh: '压力容器编组', en: 'Cryo Tank Matrix' }, value: '12 Spheres · 6 Cyls', kind: 'spec' },
    ],
    explodeOffset: [0, 0, -11.4],
    anchorLocal: [0, 6.9, 0],
    inspectCamOffset: [14.5, 5.4, 7.6],
  },
  {
    id: 'aftPropulsion',
    code: 'NISS-08',
    name: { zh: '尾部主推进簇与碳基热辐射散热器', en: 'Aft Fusion Drive & Thermal Radiators' },
    shortName: { zh: '尾部推进', en: 'Aft Drives' },
    subtitle: { zh: '三联磁约束聚变引擎与六翼散热阵', en: 'TRIPLE FUSION BELLS & 6-WING RADIATORS' },
    canonNote: {
      zh: '驱动领航员号持续伴飞地球南极 10 万公里高轨，并在危机时刻具备脱离轨道、变轨机动与高速冲刺能力。',
      en: 'Maintains the station’s 100,000 km escort trajectory ahead of Earth and provides high-thrust orbital maneuverability during emergencies.',
    },
    engineeringNote: {
      zh: '推演集成三联再生冷却磁约束聚变钟罩、液压万向作动筒、涡轮泵管路与六翼碳复合材料百叶热辐射散热阵。',
      en: 'Integrates triple regenerative-cooled magnetic fusion bells, hydraulic gimbal actuators, turbopump manifolds, and six carbon-composite louvered radiator wings.',
    },
    metrics: [
      { label: { zh: '主推进引擎', en: 'Main Thrusters' }, value: '3 × Fusion Bells', kind: 'spec' },
      { label: { zh: '热辐射散热翼', en: 'Thermal Radiators' }, value: '6 Louvered Wings', kind: 'spec' },
      { label: { zh: '排热辐射温区', en: 'Radiator Temp' }, value: '385 K (Nominal)', kind: 'spec' },
    ],
    explodeOffset: [0, 0, -16.8],
    anchorLocal: [0, -7.2, -1.5],
    inspectCamOffset: [-21, 7.5, -14],
  },
];
