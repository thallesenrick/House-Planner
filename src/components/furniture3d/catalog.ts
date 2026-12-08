export type Model3DPartKey = 'primary' | 'secondary' | 'accent' | 'detail';

export type Model3DColors = Partial<Record<Model3DPartKey, string>>;

export interface Model3DLayerDef {
  key: Model3DPartKey;
  label: string;
  subtitle: string;
  defaultColor: string;
  swatches: string[];
}

export type Model3DId =
  // Cozinha
  | 'geladeira'
  | 'balcao_cozinha'
  | 'tampo_pia'
  | 'armario_aereo'
  | 'cooktop'
  | 'microondas'
  | 'mesa_jantar'
  | 'faqueiro'
  | 'tanque'
  | 'panelas'
  | 'tapete_cozinha'
  | 'cafeteira'
  | 'airfryer'
  // Sala
  | 'sofa'
  | 'poltrona'
  | 'rack_tv'
  | 'mesa_centro'
  | 'estante'
  | 'eletronico'
  // Quarto
  | 'cama_box'
  | 'guarda_roupa'
  | 'comoda'
  | 'espelho'
  | 'cesto_roupa'
  // Escritório
  | 'escrivaninha'
  | 'cadeira_office'
  | 'toca_discos'
  // Iluminação
  | 'abajur'
  | 'luminaria_mesa'
  | 'pendente'
  // Decoração
  | 'quadro'
  | 'livros'
  | 'estatua'
  | 'planta_grande'
  | 'decoracao'
  | 'tapete_sala'
  // Lavanderia & Eletros
  | 'lava_seca'
  | 'aspirador_robo';

export type Model3DGroup =
  | 'Cozinha'
  | 'Sala'
  | 'Quarto'
  | 'Escritório'
  | 'Iluminação'
  | 'Decoração'
  | 'Lavanderia';

export interface Furniture3DMeta {
  id: Model3DId;
  label: string;
  shortLabel: string;
  group: Model3DGroup;
  accent: string;
  layers: Model3DLayerDef[];
}

const WOOD_SWATCHES = ['#9e6b43', '#c79968', '#5c3c24', '#f6f2ea', '#27272a'];
const FABRIC_SWATCHES = ['#8e735b', '#f2eadc', '#2b6e52', '#2563EB', '#3f3f46'];
const METAL_SWATCHES = ['#c6cdd4', '#27272a', '#f6f2ea', '#d49b35', '#EF4444'];
const ACCENT_SWATCHES = ['#e05a2b', '#16A34A', '#2563EB', '#EAB308', '#8B5CF6'];
const CERAMIC_SWATCHES = ['#e05a2b', '#ebe3d3', '#2b6e52', '#2c5aa0', '#27272a'];
const LEAF_SWATCHES = ['#2b6e52', '#16A34A', '#4a946b', '#1e4d38', '#65a30d'];

export const MODEL_3D_GROUPS: ('Todos' | Model3DGroup)[] = [
  'Todos',
  'Cozinha',
  'Sala',
  'Quarto',
  'Escritório',
  'Iluminação',
  'Decoração',
  'Lavanderia',
];

export const FURNITURE_3D_CATALOG: Furniture3DMeta[] = [
  // COZINHA
  {
    id: 'geladeira',
    label: 'Geladeira Frost Free Duplex',
    shortLabel: 'Geladeira',
    group: 'Cozinha',
    accent: '#9aa4ad',
    layers: [
      { key: 'primary', label: 'Portas frontais', subtitle: 'inox / pintura', defaultColor: '#d7dde3', swatches: METAL_SWATCHES },
      { key: 'secondary', label: 'Corpo lateral', subtitle: 'estrutura', defaultColor: '#b8c0c8', swatches: ['#b8c0c8', '#f6f2ea', '#27272a', '#1e293b', '#9e6b43'] },
      { key: 'detail', label: 'Puxadores & painel', subtitle: 'acabamento', defaultColor: '#27272a', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'balcao_cozinha',
    label: 'Balcão de Cozinha 4P 3G',
    shortLabel: 'Balcão',
    group: 'Cozinha',
    accent: '#b9814f',
    layers: [
      { key: 'primary', label: 'Portas e gavetas', subtitle: 'frente do móvel', defaultColor: '#f6f2ea', swatches: ['#f6f2ea', '#ebe3d3', '#9e6b43', '#27272a', '#2b6e52'] },
      { key: 'secondary', label: 'Estrutura / base', subtitle: 'madeira / corpo', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'accent', label: 'Tampo superior', subtitle: 'bancada', defaultColor: '#5c3c24', swatches: WOOD_SWATCHES },
    ],
  },
  {
    id: 'tampo_pia',
    label: 'Tampo de Pia Madeira',
    shortLabel: 'Tampo Pia',
    group: 'Cozinha',
    accent: '#9c6638',
    layers: [
      { key: 'primary', label: 'Superfície do tampo', subtitle: 'madeira / pedra', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Borda e frontão', subtitle: 'acabamento', defaultColor: '#5c3c24', swatches: WOOD_SWATCHES },
    ],
  },
  {
    id: 'armario_aereo',
    label: 'Armário Aéreo 2 Portas',
    shortLabel: 'Arm. Aéreo',
    group: 'Cozinha',
    accent: '#dcd6cb',
    layers: [
      { key: 'primary', label: 'Portas frontais', subtitle: 'MDF / laca', defaultColor: '#f6f2ea', swatches: ['#f6f2ea', '#ebe3d3', '#9e6b43', '#27272a', '#2b6e52'] },
      { key: 'secondary', label: 'Estrutura / caixa', subtitle: 'corpo lateral', defaultColor: '#ebe3d3', swatches: WOOD_SWATCHES },
      { key: 'detail', label: 'Puxadores & friso', subtitle: 'metal / madeira', defaultColor: '#c79968', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'cooktop',
    label: 'Cooktop 4 Bocas Indução',
    shortLabel: 'Cooktop',
    group: 'Cozinha',
    accent: '#e05a2b',
    layers: [
      { key: 'primary', label: 'Mesa vitrocerâmica', subtitle: 'vidro temperado', defaultColor: '#181c22', swatches: ['#181c22', '#27272a', '#f6f2ea', '#334155', '#3f3f46'] },
      { key: 'accent', label: 'Anéis de indução', subtitle: 'queimadores', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
    ],
  },
  {
    id: 'microondas',
    label: 'Micro-ondas 20L Branco',
    shortLabel: 'Micro-ondas',
    group: 'Cozinha',
    accent: '#d8d3c8',
    layers: [
      { key: 'primary', label: 'Corpo externo', subtitle: 'gabinete', defaultColor: '#f6f2ea', swatches: ['#f6f2ea', '#c6cdd4', '#27272a', '#e05a2b', '#2b6e52'] },
      { key: 'secondary', label: 'Painel lateral', subtitle: 'teclado', defaultColor: '#ebe3d3', swatches: ['#ebe3d3', '#c6cdd4', '#181c22', '#f6f2ea', '#575248'] },
      { key: 'accent', label: 'Botão destaque', subtitle: 'iniciar / LED', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
    ],
  },
  {
    id: 'mesa_jantar',
    label: 'Mesa com 4 Cadeiras',
    shortLabel: 'Mesa 4 Cad.',
    group: 'Cozinha',
    accent: '#a86f3e',
    layers: [
      { key: 'primary', label: 'Tampo da mesa', subtitle: 'madeira / laca', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Pés e estrutura', subtitle: 'base', defaultColor: '#5c3c24', swatches: WOOD_SWATCHES },
      { key: 'accent', label: 'Estofado cadeiras', subtitle: 'tecido', defaultColor: '#f2eadc', swatches: FABRIC_SWATCHES },
    ],
  },
  {
    id: 'faqueiro',
    label: 'Faqueiro Inox 24 Peças',
    shortLabel: 'Faqueiro',
    group: 'Cozinha',
    accent: '#7b8794',
    layers: [
      { key: 'primary', label: 'Talheres', subtitle: 'inox / dourado', defaultColor: '#e2e8f0', swatches: METAL_SWATCHES },
      { key: 'secondary', label: 'Organizador / bandeja', subtitle: 'madeira / acrílico', defaultColor: '#c79968', swatches: WOOD_SWATCHES },
    ],
  },
  {
    id: 'tanque',
    label: 'Tanque Polipropileno 34L',
    shortLabel: 'Tanque 34L',
    group: 'Cozinha',
    accent: '#cbd5e1',
    layers: [
      { key: 'primary', label: 'Cuba do tanque', subtitle: 'polipropileno / inox', defaultColor: '#f6f2ea', swatches: ['#f6f2ea', '#cbd5e1', '#94a3b8', '#27272a', '#ebe3d3'] },
      { key: 'detail', label: 'Torneira & ralo', subtitle: 'metal', defaultColor: '#e2e8f0', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'panelas',
    label: 'Jogo de Panelas Cerâmica',
    shortLabel: 'Panelas',
    group: 'Cozinha',
    accent: '#4b5563',
    layers: [
      { key: 'primary', label: 'Corpo das panelas', subtitle: 'cerâmica antiaderente', defaultColor: '#36393f', swatches: ['#36393f', '#f6f2ea', '#e05a2b', '#2b6e52', '#2563EB'] },
      { key: 'accent', label: 'Cabos e alças', subtitle: 'cobre / madeira', defaultColor: '#c87446', swatches: ['#c87446', '#c79968', '#d49b35', '#27272a', '#e2e8f0'] },
    ],
  },
  {
    id: 'tapete_cozinha',
    label: 'Kit Tapete Cozinha 3 Pçs',
    shortLabel: 'Tapete Coz.',
    group: 'Cozinha',
    accent: '#b8764c',
    layers: [
      { key: 'primary', label: 'Base do tapete', subtitle: 'tecido / sisal', defaultColor: '#d5c7b2', swatches: FABRIC_SWATCHES },
      { key: 'accent', label: 'Listras / detalhes', subtitle: 'estampa', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
    ],
  },
  {
    id: 'cafeteira',
    label: 'Cafeteira Espresso Retrô',
    shortLabel: 'Cafeteira',
    group: 'Cozinha',
    accent: '#c0482b',
    layers: [
      { key: 'primary', label: 'Corpo principal', subtitle: 'esmaltado retrô', defaultColor: '#e05a2b', swatches: ['#e05a2b', '#27272a', '#f6f2ea', '#2b6e52', '#2563EB'] },
      { key: 'secondary', label: 'Cabeçote & bandeja', subtitle: 'inox / cromado', defaultColor: '#e2e8f0', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'airfryer',
    label: 'Air Fryer / Fritadeira',
    shortLabel: 'Air Fryer',
    group: 'Cozinha',
    accent: '#2f3238',
    layers: [
      { key: 'primary', label: 'Corpo externo', subtitle: 'acabamento', defaultColor: '#27272a', swatches: ['#27272a', '#f6f2ea', '#c6cdd4', '#EF4444', '#2b6e52'] },
      { key: 'accent', label: 'Detalhes & puxador', subtitle: 'inox / metal', defaultColor: '#c6cdd4', swatches: METAL_SWATCHES },
    ],
  },

  // SALA
  {
    id: 'sofa',
    label: 'Sofá 3 Lugares Retrátil',
    shortLabel: 'Sofá 3L',
    group: 'Sala',
    accent: '#8c6f5a',
    layers: [
      { key: 'primary', label: 'Estofado principal', subtitle: 'veludo / linho', defaultColor: '#8e735b', swatches: FABRIC_SWATCHES },
      { key: 'accent', label: 'Almofadas decorativas', subtitle: 'contraste', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
      { key: 'secondary', label: 'Base e pés', subtitle: 'madeira', defaultColor: '#5c3c24', swatches: WOOD_SWATCHES },
    ],
  },
  {
    id: 'poltrona',
    label: 'Poltrona Mid-Century',
    shortLabel: 'Poltrona',
    group: 'Sala',
    accent: '#2b6e52',
    layers: [
      { key: 'primary', label: 'Estofado', subtitle: 'tecido / couro', defaultColor: '#2b6e52', swatches: FABRIC_SWATCHES },
      { key: 'secondary', label: 'Estrutura madeira', subtitle: 'braços e pés', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'accent', label: 'Almofada lombar', subtitle: 'detalhe', defaultColor: '#f2eadc', swatches: ACCENT_SWATCHES },
    ],
  },
  {
    id: 'rack_tv',
    label: 'Rack / Aparador Retrô',
    shortLabel: 'Rack TV',
    group: 'Sala',
    accent: '#a66e3f',
    layers: [
      { key: 'primary', label: 'Estrutura madeira', subtitle: 'caixa e nicho', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Portas frontais', subtitle: 'laca / MDF', defaultColor: '#f6f2ea', swatches: ['#f6f2ea', '#27272a', '#c79968', '#2b6e52', '#ebe3d3'] },
      { key: 'detail', label: 'Pés e puxadores', subtitle: 'acabamento', defaultColor: '#d49b35', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'mesa_centro',
    label: 'Mesa de Centro Madeira',
    shortLabel: 'Mesa Centro',
    group: 'Sala',
    accent: '#b9895b',
    layers: [
      { key: 'primary', label: 'Tampo principal', subtitle: 'madeira / mármore', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Prateleira e pés', subtitle: 'base', defaultColor: '#5c3c24', swatches: WOOD_SWATCHES },
    ],
  },
  {
    id: 'estante',
    label: 'Estante Industrial 4 Niv.',
    shortLabel: 'Estante',
    group: 'Sala',
    accent: '#575248',
    layers: [
      { key: 'primary', label: 'Prateleiras', subtitle: 'madeira', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Estrutura metálica', subtitle: 'aço / ferro', defaultColor: '#27272a', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'eletronico',
    label: 'TV / Monitor Ultrawide',
    shortLabel: 'TV / Monitor',
    group: 'Sala',
    accent: '#2c5aa0',
    layers: [
      { key: 'primary', label: 'Moldura da tela', subtitle: 'gabinete', defaultColor: '#27272a', swatches: METAL_SWATCHES },
      { key: 'secondary', label: 'Pedestal / base', subtitle: 'suporte', defaultColor: '#c6cdd4', swatches: METAL_SWATCHES },
    ],
  },

  // QUARTO
  {
    id: 'cama_box',
    label: 'Cama Box Baú Casal',
    shortLabel: 'Cama Box',
    group: 'Quarto',
    accent: '#e05a2b',
    layers: [
      { key: 'secondary', label: 'Base box baú', subtitle: 'revestimento', defaultColor: '#ebe3d3', swatches: FABRIC_SWATCHES },
      { key: 'primary', label: 'Colchão / lençol', subtitle: 'tecido', defaultColor: '#f6f2ea', swatches: ['#f6f2ea', '#ebe3d3', '#cbd5e1', '#94a3b8', '#27272a'] },
      { key: 'accent', label: 'Manta / peseira', subtitle: 'cor destaque', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
      { key: 'detail', label: 'Travesseiros', subtitle: 'fronhas', defaultColor: '#f2eadc', swatches: FABRIC_SWATCHES },
    ],
  },
  {
    id: 'guarda_roupa',
    label: 'Guarda-Roupa 3P Correr',
    shortLabel: 'Guarda-Roupa',
    group: 'Quarto',
    accent: '#a86f3e',
    layers: [
      { key: 'primary', label: 'Portas laterais', subtitle: 'madeira / laca', defaultColor: '#c79968', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Estrutura principal', subtitle: 'laterais e topo', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'detail', label: 'Perfis e puxadores', subtitle: 'alumínio', defaultColor: '#c6cdd4', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'comoda',
    label: 'Cômoda / Criado-Mudo',
    shortLabel: 'Cômoda',
    group: 'Quarto',
    accent: '#b58458',
    layers: [
      { key: 'primary', label: 'Frente das gavetas', subtitle: 'laca / madeira', defaultColor: '#ebe3d3', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Estrutura externa', subtitle: 'corpo e tampo', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'detail', label: 'Puxadores', subtitle: 'latão / metal', defaultColor: '#d49b35', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'espelho',
    label: 'Espelho de Corpo Inteiro',
    shortLabel: 'Espelho',
    group: 'Quarto',
    accent: '#9bb5c7',
    layers: [
      { key: 'primary', label: 'Moldura arco', subtitle: 'metal / madeira', defaultColor: '#d49b35', swatches: METAL_SWATCHES },
      { key: 'secondary', label: 'Apoio traseiro', subtitle: 'suporte', defaultColor: '#27272a', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'cesto_roupa',
    label: 'Cesto de Roupa',
    shortLabel: 'Cesto Roupa',
    group: 'Quarto',
    accent: '#c9a679',
    layers: [
      { key: 'primary', label: 'Corpo do cesto', subtitle: 'bambu / fibra', defaultColor: '#c49c6e', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Tampa superior', subtitle: 'tecido / madeira', defaultColor: '#ebe3d3', swatches: FABRIC_SWATCHES },
    ],
  },

  // ESCRITÓRIO
  {
    id: 'escrivaninha',
    label: 'Escrivaninha Home Office',
    shortLabel: 'Escrivaninha',
    group: 'Escritório',
    accent: '#9e6b43',
    layers: [
      { key: 'primary', label: 'Tampo da mesa', subtitle: 'madeira / MDF', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Gaveteiro lateral', subtitle: 'corpo', defaultColor: '#f6f2ea', swatches: ['#f6f2ea', '#27272a', '#9e6b43', '#ebe3d3', '#2b6e52'] },
      { key: 'detail', label: 'Estrutura / pé metal', subtitle: 'aço', defaultColor: '#27272a', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'cadeira_office',
    label: 'Cadeira Ergonômica',
    shortLabel: 'Cad. Office',
    group: 'Escritório',
    accent: '#3f3f46',
    layers: [
      { key: 'primary', label: 'Assento e encosto', subtitle: 'tela mesh', defaultColor: '#3f434a', swatches: ['#3f434a', '#111827', '#cbd5e1', '#2563EB', '#16A34A'] },
      { key: 'secondary', label: 'Estrutura e base', subtitle: 'nylon / cromado', defaultColor: '#27272a', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'toca_discos',
    label: 'Toca-Discos / Hi-Fi Vinil',
    shortLabel: 'Toca-Discos',
    group: 'Escritório',
    accent: '#d4941e',
    layers: [
      { key: 'primary', label: 'Caixa / plinth', subtitle: 'madeira / laca', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'accent', label: 'Selo do vinil', subtitle: 'detalhe LP', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
    ],
  },

  // ILUMINAÇÃO
  {
    id: 'abajur',
    label: 'Abajur de Piso Tripé',
    shortLabel: 'Abajur Tripé',
    group: 'Iluminação',
    accent: '#e6b86a',
    layers: [
      { key: 'primary', label: 'Cúpula de tecido', subtitle: 'difusor', defaultColor: '#fbf3e0', swatches: ['#fbf3e0', '#ffffff', '#e05a2b', '#27272a', '#2b6e52'] },
      { key: 'secondary', label: 'Pernas do tripé', subtitle: 'madeira / metal', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'detail', label: 'Conexão central', subtitle: 'latão / aço', defaultColor: '#d49b35', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'luminaria_mesa',
    label: 'Luminária Cogumelo Retrô',
    shortLabel: 'Lum. Mesa',
    group: 'Iluminação',
    accent: '#e05a2b',
    layers: [
      { key: 'primary', label: 'Cúpula cogumelo', subtitle: 'acrílico / vidro', defaultColor: '#f59e42', swatches: ACCENT_SWATCHES },
      { key: 'secondary', label: 'Haste central', subtitle: 'cerâmica / metal', defaultColor: '#f6f2ea', swatches: CERAMIC_SWATCHES },
      { key: 'detail', label: 'Base inferior', subtitle: 'latão / metal', defaultColor: '#d49b35', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'pendente',
    label: 'Luminária Pendente / Lustre',
    shortLabel: 'Pendente',
    group: 'Iluminação',
    accent: '#d4941e',
    layers: [
      { key: 'primary', label: 'Cúpula externa', subtitle: 'alumínio pintado', defaultColor: '#27272a', swatches: ['#27272a', '#f6f2ea', '#e05a2b', '#2b6e52', '#d49b35'] },
      { key: 'detail', label: 'Soquete metálico', subtitle: 'latão / cobre', defaultColor: '#d49b35', swatches: METAL_SWATCHES },
    ],
  },

  // DECORAÇÃO
  {
    id: 'quadro',
    label: 'Quadro / Arte em Moldura',
    shortLabel: 'Quadro',
    group: 'Decoração',
    accent: '#b83b5e',
    layers: [
      { key: 'primary', label: 'Cor da moldura', subtitle: 'madeira / metal', defaultColor: '#9e6b43', swatches: WOOD_SWATCHES },
      { key: 'secondary', label: 'Fundo / paspatur', subtitle: 'papel arte', defaultColor: '#ebe3d3', swatches: ['#ebe3d3', '#ffffff', '#181c22', '#d5c7b2', '#e2e8f0'] },
      { key: 'accent', label: 'Cor principal da arte', subtitle: 'formas geométricas', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
    ],
  },
  {
    id: 'livros',
    label: 'Livros & Aparador',
    shortLabel: 'Livros',
    group: 'Decoração',
    accent: '#2c5aa0',
    layers: [
      { key: 'primary', label: 'Capas principais', subtitle: 'coleção', defaultColor: '#2c5aa0', swatches: ACCENT_SWATCHES },
      { key: 'accent', label: 'Livro em destaque', subtitle: 'capa contraste', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
      { key: 'detail', label: 'Aparador lateral', subtitle: 'metal / latão', defaultColor: '#d49b35', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'estatua',
    label: 'Estátua / Escultura Pedestal',
    shortLabel: 'Estátua',
    group: 'Decoração',
    accent: '#d6cfc2',
    layers: [
      { key: 'primary', label: 'Cor da escultura', subtitle: 'gesso / cerâmica', defaultColor: '#ebe3d3', swatches: CERAMIC_SWATCHES },
      { key: 'secondary', label: 'Pedestal / coluna', subtitle: 'mármore / pedra', defaultColor: '#e8e2d7', swatches: ['#e8e2d7', '#27272a', '#9e6b43', '#cbd5e1', '#5c3c24'] },
      { key: 'detail', label: 'Esfera metálica', subtitle: 'latão / ouro', defaultColor: '#d49b35', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'planta_grande',
    label: 'Planta Grande de Piso',
    shortLabel: 'Planta Piso',
    group: 'Decoração',
    accent: '#2b6e52',
    layers: [
      { key: 'primary', label: 'Cor do vaso', subtitle: 'cerâmica / cimento', defaultColor: '#ebe3d3', swatches: CERAMIC_SWATCHES },
      { key: 'accent', label: 'Cor das folhas', subtitle: 'folhagem', defaultColor: '#2b6e52', swatches: LEAF_SWATCHES },
    ],
  },
  {
    id: 'decoracao',
    label: 'Vaso Cerâmica c/ Planta',
    shortLabel: 'Vaso Planta',
    group: 'Decoração',
    accent: '#4a8c6f',
    layers: [
      { key: 'primary', label: 'Cor do vaso', subtitle: 'cerâmica', defaultColor: '#e05a2b', swatches: CERAMIC_SWATCHES },
      { key: 'secondary', label: 'Cor dos pés/suporte', subtitle: 'madeira / metal', defaultColor: '#c79968', swatches: WOOD_SWATCHES },
      { key: 'accent', label: 'Cor da folhagem', subtitle: 'planta', defaultColor: '#2b6e52', swatches: LEAF_SWATCHES },
    ],
  },
  {
    id: 'tapete_sala',
    label: 'Tapete Geométrico Sala',
    shortLabel: 'Tapete Sala',
    group: 'Decoração',
    accent: '#c98a5b',
    layers: [
      { key: 'primary', label: 'Base do tapete', subtitle: 'lã / algodão', defaultColor: '#ebe3d3', swatches: FABRIC_SWATCHES },
      { key: 'accent', label: 'Bloco geométrico 1', subtitle: 'destaque', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
      { key: 'secondary', label: 'Bloco geométrico 2', subtitle: 'complementar', defaultColor: '#2b6e52', swatches: ACCENT_SWATCHES },
    ],
  },

  // LAVANDERIA
  {
    id: 'lava_seca',
    label: 'Máquina Lava e Seca',
    shortLabel: 'Lava e Seca',
    group: 'Lavanderia',
    accent: '#8e99a4',
    layers: [
      { key: 'primary', label: 'Gabinete externo', subtitle: 'inox / branco', defaultColor: '#c6cdd4', swatches: METAL_SWATCHES },
      { key: 'secondary', label: 'Painel superior', subtitle: 'comandos', defaultColor: '#f6f2ea', swatches: ['#f6f2ea', '#27272a', '#c6cdd4', '#1e293b', '#ebe3d3'] },
      { key: 'detail', label: 'Aro da porta', subtitle: 'acabamento', defaultColor: '#27272a', swatches: METAL_SWATCHES },
    ],
  },
  {
    id: 'aspirador_robo',
    label: 'Aspirador Robô Inteligente',
    shortLabel: 'Robô Aspir.',
    group: 'Lavanderia',
    accent: '#e5e7eb',
    layers: [
      { key: 'primary', label: 'Carcaça superior', subtitle: 'fosco', defaultColor: '#f6f2ea', swatches: ['#f6f2ea', '#27272a', '#c6cdd4', '#2563EB', '#EF4444'] },
      { key: 'accent', label: 'Sensor LiDAR', subtitle: 'torre laser', defaultColor: '#e05a2b', swatches: ACCENT_SWATCHES },
    ],
  },
];

export const FURNITURE_3D_MAP: Record<Model3DId, Furniture3DMeta> = FURNITURE_3D_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<Model3DId, Furniture3DMeta>
);
