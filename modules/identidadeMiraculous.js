const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const kwData = require('../data/kwamis_db.json');
const dialogos = require('../data/kwami_dialogos.json');
const { loadDB, saveDB } = require('../utils/db');
const { resolverJidUnificado, acharOuMigrarRegistro, limparNumero, variantesNumeroBR } = require('../utils/jidResolver');
const { decorarNatal, montarPlacaSimih, estilizarBoldItalic, aplicarFonte } = require('../utils/natal');
const { gerarCardKwami } = require('../utils/graphics');
const { enviarGifOuImagem } = require('../utils/gifHelper');
const { gerarDialogoKwamiIA, getEmojiKwami, descreverEstagioVinculo } = require('../utils/kwamiAI');
const {
  obterApelidosKwami,
  salvarApelidoKwami,
  detectarPedidoApelidoNatural,
  obterAprendizadosPortador,
  salvarAprendizadoPortador,
  extrairAprendizadoNatural,
  obterPersonalidadeCustomKwami,
  salvarPersonalidadeCustomKwami,
  resetarPersonalidadeCustomKwami,
  detectarPedidoMudancaPersonalidade,
  detectarPedidoResetPersonalidade,
  detectarAssuntoMusical,
  limparTagMusicaDaFala,
  executarAcoesInterativasKwamiPosFala
} = require('./kwamiInterativoV58');
const { KWAMIS_DIR, KWAMIS_CUSTOM_DIR, limparMidiaCustomKwami, buscarMidiaKwami, enviarComMidiaKwami } = require('../utils/kwamiMedia');
const { comandoExiste, rodarBinarioSeguro } = require('../utils/mediaEngine');
const { verificarAdmin } = require('./personalizar');
const msgIdParaKwami = new Map();
const kwamiCooldown10s = new Map();

const TRANS_DIR = path.join(__dirname, '..', 'assets', 'transformacoes');
if (!fs.existsSync(TRANS_DIR)) fs.mkdirSync(TRANS_DIR, { recursive: true });

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

// Estética exclusiva e ultra-decorada para cada um dos 20 Kwamis!
const ESTETICA_KWAMI = {
  tikki:  { simbolos: '🐞 ✦ 🎀 ✧ ⋆', ornamento: '୨ৎ', icone: '🐞', cit: 'A criação sempre encontra uma saída onde ninguém vê.' },
  plagg:  { simbolos: '🐾 ❖ 🧀 ✧ 🌙', ornamento: '❖',  icone: '🐾', cit: 'Destruição com estilo... e de preferência com Camembert.' },
  sass:   { simbolos: '🐍 🎶 🌊 ∞ ✧', ornamento: '୨ৎ', icone: '🐍', cit: 'O tempo concede uma segunda chance a quem sabe ouvir.' },
  trixx:  { simbolos: '🦊 ✧ ♪ ✦ 🍂', ornamento: '୨ৎ', icone: '🦊', cit: 'Uma ilusão bem tecida vale mais que mil golpes.' },
  wayzz:  { simbolos: '🐢 🛡️ ✦ ◈ 🌿', ornamento: '◈',  icone: '🐢', cit: 'A verdadeira proteção nasce da serenidade.' },
  pollen: { simbolos: '🐝 ♛ ✦ ✧ ★', ornamento: '୨ৎ', icone: '🐝', cit: 'Ação precisa e elegância real em cada movimento.' },
  nooroo: { simbolos: '🦋 ❖ ✦ ✧ 🌙', ornamento: '୨ৎ', icone: '🦋', cit: 'P-por favor... os Miraculous não foram feitos para o mal...' },
  duusu:  { simbolos: '🦚 ✧ ✦ ◈ ∞', ornamento: '୨ৎ', icone: '🦚', cit: 'Cada sentimento sincero dá vida a algo extraordinário.' },
  kaalki: { simbolos: '🐴 ✦ ◈ ✧ ★', ornamento: '◈',  icone: '🐴', cit: 'Nenhuma distância existe para quem abre seus próprios caminhos.' },
  fluff:  { simbolos: '🐇 ⏳ ∞ ✦ ✧', ornamento: '୨ৎ', icone: '🐇', cit: 'Passado, presente e futuro dançam na mesma toca.' },
  longg:  { simbolos: '🐉 ⚡ ❄ ✦ 🌊', ornamento: '❖',  icone: '🐉', cit: 'Água, vento e relâmpago obedecem à mente disciplinada.' },
  mullo:  { simbolos: '🐭 ✦ ✧ ⋆ ♡', ornamento: '୨ৎ', icone: '🐭', cit: 'Pequenos gestos multiplicados mudam o mundo inteiro.' },
  roarr:  { simbolos: '🐯 ⚡ ✦ ❖ ✧', ornamento: '❖',  icone: '🐯', cit: 'Coragem silenciosa explode quando chega a hora certa.' },
  barkk:  { simbolos: '🐶 ✦ ◈ ✧ ★', ornamento: '୨ৎ', icone: '🐶', cit: 'Lealdade inabalável sempre traz de volta o que importa.' },
  daizzi: { simbolos: '🐷 ♡ ✧ ⋆ ✦', ornamento: '୨ৎ', icone: '♡',  cit: 'Alegria pura é a luz que vence qualquer sombra.' },
  stompp: { simbolos: '🐂 🛡️ ◈ ✦ ❖', ornamento: '◈',  icone: '🐂', cit: 'Firmeza inabalável diante de qualquer tempestade.' },
  ziggy:  { simbolos: '🐐 ✒ ✦ ✧ ⋆', ornamento: '୨ৎ', icone: '🐐', cit: 'Tudo o que a imaginação desenha pode ganhar forma.' },
  xuppu:  { simbolos: '🐒 ★ ✧ ✦ ♪', ornamento: '୨ৎ', icone: '🐒', cit: 'Um toque de caos criativo desconserta qualquer inimigo.' },
  orikko: { simbolos: '🐓 ★ ✦ ✧ ☀', ornamento: '◈',  icone: '🐓', cit: 'A confiança desperta o poder exato que o momento pede.' },
  mannoli: { simbolos: '🌺 🪶 🩵 ✨', ornamento: '୨୧', icone: '🌺', cit: "As asas mais leves alcançam os céus mais altos... basta seguir o bater do coração." },
  noctta:  { simbolos: '🦉 🌙 🔮 ✨', ornamento: '୨ৎ', icone: '🦉', cit: 'Na quietude da noite, toda verdade se revela.' },
  luppi:   { simbolos: '🐺 🌙 ❄️ 💙', ornamento: '୨ৎ', icone: '🐺', cit: 'A força do lobo é a alcateia, e a força da alcateia é o lobo.' },
  axo:     { simbolos: '🫧 🩷 🌊 ✨', ornamento: '୨୧', icone: '🫧', cit: 'Com calma e leveza, todo coração se regenera.' },
  cygni:   { simbolos: '🦢 🤍 💎 ✨', ornamento: '୨୧', icone: '🦢', cit: 'A graça transforma qualquer tempestade em dança.' },
  nyx:     { simbolos: '🐆 💜 🌑 ⚡', ornamento: '୨ৎ', icone: '🐆', cit: 'O passo silencioso sempre chega primeiro.' },
  arari:   { simbolos: '🦜 🌈 🩵 ☀️', ornamento: '୨୧', icone: '🦜', cit: 'Onde há cor e voz, o mundo ganha vida.' },
  liiri:  { simbolos: '🦅 ✦ ✧ ★ ༄', ornamento: '◈',  icone: '🦅', cit: 'Asas livres atravessam qualquer fronteira do medo.' }
};

// Gatilhos OFICIAIS em Português (BR) — Transformação & Destransformação (funcionam em qualquer frase!)
const GATILHOS_TRANSFORMACAO = [
  { kwamiId: 'tikki',  heroi: 'Ladybug',          frases: ['tikki transformar', 'tikki pontos ativar', 'tikki spots on'] },
  { kwamiId: 'plagg',  heroi: 'Cat Noir',         frases: ['plagg mostrar as garras', 'mostrar as garras', 'plagg claws out', 'plagg transformar'] },
  { kwamiId: 'sass',   heroi: 'Viperion',         frases: ['sass soltar escamas', 'soltar escamas', 'sass escamas deslizar', 'sass scales slither', 'sass transformar'] },
  { kwamiId: 'trixx',  heroi: 'Rena Rouge',       frases: ['trixx disparar', 'trixx lets pounce', 'trixx transformar'] },
  { kwamiId: 'wayzz',  heroi: 'Carapace',         frases: ['wayzz hora do casco', 'hora do casco', 'wayzz shell on', 'wayzz transformar'] },
  { kwamiId: 'pollen', heroi: 'Vesperia',         frases: ['pollen ativar', 'pollen buzz on', 'pollen transformar'] },
  { kwamiId: 'nooroo', heroi: 'Chrysalis',        frases: ['nooroo asas negras crescam', 'asas negras crescam', 'nooroo espalhe suas asas', 'nooroo dark wings rise', 'nooroo transformar', 'chrysalis transformar'] },
  { kwamiId: 'duusu',  heroi: 'Argos',            frases: ['duusu abrir minhas asas', 'abrir minhas asas', 'duusu espalhe minhas penas', 'duusu spread my feathers', 'duusu transformar'] },
  { kwamiId: 'kaalki', heroi: 'Pegasus',          frases: ['kaalki galope total', 'galope total', 'kaalki full gallop', 'kaalki transformar'] },
  { kwamiId: 'fluff',  heroi: 'Bunnyx',           frases: ['fluff sentido horario', 'sentido horario', 'fluff clockwise', 'fluff transformar'] },
  { kwamiId: 'longg',  heroi: 'Ryuko',            frases: ['longg trazer a tempestade', 'trazer a tempestade', 'longg traga a tempestade', 'longg bring the storm', 'longg transformar'] },
  { kwamiId: 'mullo',  heroi: 'Polymouse',        frases: ['mullo guinchar', 'mullo get squeaky', 'mullo transformar'] },
  { kwamiId: 'roarr',  heroi: 'Tigresa Púrpura',  frases: ['roaar pintar listras', 'roarr pintar listras', 'pintar listras', 'roarr stripes on', 'roaar transformar', 'roarr transformar'] },
  { kwamiId: 'barkk',  heroi: 'Miss Hound',       frases: ['barkk na caca', 'na caca', 'barkk on the hunt', 'barkk transformar'] },
  { kwamiId: 'daizzi', heroi: 'Pigella',          frases: ['daizzi alegrar', 'daizzi regozijar', 'daizzi rejoice', 'daizzi transformar'] },
  { kwamiId: 'stompp', heroi: 'Minotaurox',       frases: ['stompp abrir caminho', 'abrir caminho', 'stompp make way', 'stompp transformar'] },
  { kwamiId: 'ziggy',  heroi: 'Caprikid',         frases: ['ziggy mostrar chifres', 'mostrar chifres', 'ziggy horns out', 'ziggy transformar'] },
  { kwamiId: 'xuppu',  heroi: 'Rei Macaco',       frases: ['tuppu hora do show', 'xuppu hora do show', 'hora do show', 'xuppu showtime', 'tuppu transformar', 'xuppu transformar'] },
  { kwamiId: 'orikko', heroi: 'Galo Corajoso',    frases: ['orikko nascer do sol', 'nascer do sol', 'orikko sunrise', 'orikko transformar'] },
  { kwamiId: 'liiri',  heroi: 'Eagle',            frases: ['liiri asas da liberdade', 'asas da liberdade', 'liiri wings of liberty', 'liiri transformar'] }
];

const GATILHOS_DESTRANSFORMACAO = [
  { kwamiId: 'tikki',  heroi: 'Ladybug',         frases: ['tikki desligar', 'tikki spots off'] },
  { kwamiId: 'plagg',  heroi: 'Cat Noir',        frases: ['plagg esconder as garras', 'esconder as garras', 'plagg claws in'] },
  { kwamiId: 'sass',   heroi: 'Viperion',        frases: ['sass recolher escamas', 'recolher escamas', 'sass scales rest'] },
  { kwamiId: 'trixx',  heroi: 'Rena Rouge',      frases: ['trixx descansar', 'trixx lets rest'] },
  { kwamiId: 'wayzz',  heroi: 'Carapace',        frases: ['wayzz tirar o casco', 'tirar o casco', 'wayzz shell off'] },
  { kwamiId: 'pollen', heroi: 'Vesperia',        frases: ['pollen desativar', 'pollen buzz off'] },
  { kwamiId: 'nooroo', heroi: 'Chrysalis',       frases: ['nooroo asas negras caiam', 'asas negras caiam', 'nooroo dark wings fall'] },
  { kwamiId: 'duusu',  heroi: 'Argos',           frases: ['duusu fechar minhas asas', 'fechar minhas asas', 'duusu fall my feathers'] },
  { kwamiId: 'kaalki', heroi: 'Pegasus',         frases: ['kaalki desmontar', 'kaalki dismount'] },
  { kwamiId: 'fluff',  heroi: 'Bunnyx',          frases: ['fluff sentido anti-horario', 'fluff sentido anti horario', 'sentido anti-horario', 'fluff counterclockwise'] },
  { kwamiId: 'longg',  heroi: 'Ryuko',           frases: ['longg abrir nuvens', 'abrir nuvens', 'longg open sky'] },
  { kwamiId: 'mullo',  heroi: 'Polymouse',       frases: ['mullo parar de guinchar', 'parar de guinchar', 'mullo stop squeaking'] },
  { kwamiId: 'roarr',  heroi: 'Tigresa Púrpura', frases: ['roaar apagar listras', 'roarr apagar listras', 'apagar listras', 'roarr stripes off'] },
  { kwamiId: 'barkk',  heroi: 'Miss Hound',      frases: ['barkk fim da caca', 'fim da caca', 'barkk off the hunt'] },
  { kwamiId: 'daizzi', heroi: 'Pigella',         frases: ['daizzi acalmar', 'daizzi calm down'] },
  { kwamiId: 'stompp', heroi: 'Minotaurox',      frases: ['stompp dar passagem', 'dar passagem', 'stompp step aside'] },
  { kwamiId: 'ziggy',  heroi: 'Caprikid',        frases: ['ziggy guardar chifres', 'guardar chifres', 'ziggy horns in'] },
  { kwamiId: 'xuppu',  heroi: 'Rei Macaco',      frases: ['tuppu fim do show', 'xuppu fim do show', 'fim do show', 'xuppu nap time'] },
  { kwamiId: 'orikko', heroi: 'Galo Corajoso',   frases: ['orikko por do sol', 'por do sol', 'orikko sunset'] },
  { kwamiId: 'liiri',  heroi: 'Eagle',           frases: ['liiri recolher asas', 'recolher asas', 'liiri wings of prey'] }
];

const PERSONAGENS_MIRA = [
  { id: 'luka', nome: 'Luka Couffaine', heroi: 'Viperion', miraculous: 'Cobra', kwamiId: 'sass', citacao: 'Cada coração tem sua própria melodia; basta aprender a ouvir.', simbolos: '🎸 🎶 🐍 🌊', icone: '🎸' },
  { id: 'marinette', nome: 'Marinette Dupain-Cheng', heroi: 'Ladybug', miraculous: 'Joaninha', kwamiId: 'tikki', citacao: 'Sempre existe uma saída criativa quando acreditamos.', simbolos: '🐞 ✦ 🎀 ✧', icone: '🐞' },
  { id: 'adrien', nome: 'Adrien Agreste', heroi: 'Cat Noir', miraculous: 'Gato Negro', kwamiId: 'plagg', citacao: 'Nos telhados de Paris, a liberdade fala mais alto.', simbolos: '🐾 ✦ 🌙 ✧', icone: '🐾' },
  { id: 'alya', nome: 'Alya Césaire', heroi: 'Rena Rouge', miraculous: 'Raposa', kwamiId: 'trixx', citacao: 'Uma boa ilusão revela a verdade no momento certo.', simbolos: '🦊 ♪ ✦ ✧', icone: '🦊' },
  { id: 'nino', nome: 'Nino Lahiffe', heroi: 'Carapace', miraculous: 'Tartaruga', kwamiId: 'wayzz', citacao: 'Proteger os amigos vem sempre em primeiro lugar.', simbolos: '🐢 🛡️ 🎧 ♪', icone: '🐢' },
  { id: 'zoe', nome: 'Zoé Lee', heroi: 'Vesperia', miraculous: 'Abelha', kwamiId: 'pollen', citacao: 'Ser gentil também exige muita coragem.', simbolos: '🐝 ✦ ✧ ★', icone: '🐝' },
  { id: 'chloe', nome: 'Chloé Bourgeois', heroi: 'Queen Bee', miraculous: 'Abelha', kwamiId: 'pollen', citacao: 'Brilho e atitude não são opcionais.', simbolos: '👑 🐝 ✦ ✧', icone: '👑' },
  { id: 'kagami', nome: 'Kagami Tsurugi', heroi: 'Ryuko', miraculous: 'Dragão', kwamiId: 'longg', citacao: 'Hesitação é derrota; foco é vitória.', simbolos: '🐉 ⚔ ❄ ⚡', icone: '🐉' },
  { id: 'alix', nome: 'Alix Kubdel', heroi: 'Bunnyx', miraculous: 'Coelho', kwamiId: 'fluff', citacao: 'O tempo sempre encontra o jeito certo de se encaixar.', simbolos: '🐇 ⏳ ✦ ∞', icone: '🐇' },
  { id: 'max', nome: 'Max Kanté', heroi: 'Pegasus', miraculous: 'Cavalo', kwamiId: 'kaalki', citacao: 'A probabilidade de vencermos juntos é de 99,9%.', simbolos: '🐴 ✦ ◈ ✧', icone: '🐴' },
  { id: 'juleka', nome: 'Juleka Couffaine', heroi: 'Tigresa Púrpura', miraculous: 'Tigre', kwamiId: 'roarr', citacao: 'Mesmo em voz baixa, minha força ecoa alto.', simbolos: '🐯 🎸 ✦ ✧', icone: '🐯' },
  { id: 'rose', nome: 'Rose Lavillant', heroi: 'Pigella', miraculous: 'Porco', kwamiId: 'daizzi', citacao: 'Sempre existe luz dentro de qualquer coração.', simbolos: '🐷 ♡ ✧ ✦', icone: '♡' },
  { id: 'mylene', nome: 'Mylène Haprèle', heroi: 'Polymouse', miraculous: 'Rato', kwamiId: 'mullo', citacao: 'Coragem é seguir em frente mesmo sentindo medo.', simbolos: '🐭 ✦ ✧ ◈', icone: '🐭' },
  { id: 'ivan', nome: 'Ivan Bruel', heroi: 'Minotaurox', miraculous: 'Boi', kwamiId: 'stompp', citacao: 'Força verdadeira serve para proteger.', simbolos: '🐂 🛡️ ✦ ◈', icone: '🐂' },
  { id: 'nathaniel', nome: 'Nathaniel Kurtzberg', heroi: 'Caprikid', miraculous: 'Cabra', kwamiId: 'ziggy', citacao: 'A imaginação pode desenhar novos caminhos.', simbolos: '🐐 ✒ ✦ ✧', icone: '🐐' },
  { id: 'marc', nome: 'Marc Anciel', heroi: 'Galo Corajoso', miraculous: 'Galo', kwamiId: 'orikko', citacao: 'Cada história ganha vida quando acreditamos nela.', simbolos: '🐓 ✦ ✧ ★', icone: '🐓' },
  { id: 'kim', nome: 'Lê Chiến Kim', heroi: 'Rei Macaco', miraculous: 'Macaco', kwamiId: 'xuppu', citacao: 'Quando o caos ajuda o bem, o show começa!', simbolos: '🐒 ★ ✦ ✧', icone: '🐒' },
  { id: 'sabrina', nome: 'Sabrina Raincomprix', heroi: 'Miss Hound', miraculous: 'Cachorro', kwamiId: 'barkk', citacao: 'Lealdade e dedicação nunca falham.', simbolos: '🐶 ✦ ◈ ✧', icone: '🐶' },
  { id: 'felix', nome: 'Félix Fathom', heroi: 'Argos', miraculous: 'Pavão', kwamiId: 'duusu', citacao: 'Liberdade é o maior presente que existe.', simbolos: '🦚 ✦ ◈ ∞', icone: '🦚' },
  { id: 'chrysalis', nome: 'Cerise Bianca (Chrysalis)', heroi: 'Chrysalis', miraculous: 'Borboleta', kwamiId: 'nooroo', citacao: 'Nas sombras de Paris, cada tristeza oculta se transforma em poder.', simbolos: '🦋 ❖ ✦ 🌙', icone: '🦋' },
  { id: 'jessica', nome: 'Jessica Keynes', heroi: 'Eagle', miraculous: 'Águia', kwamiId: 'liiri', citacao: 'Liberte-se das suas próprias amarras.', simbolos: '🦅 ✦ ✧ ★', icone: '🦅' }
];

// ==============================================================================
// PERSONAGENS DE MIRACULOUS COM PODERES FORA DA CAIXA CHINESA (Fei Wu, Eagle,
// Uncanny Valley, Majestia, Knightowl, Shadybug, Claw Noir, Betterfly, Su-Han, etc.)
// ==============================================================================
const PODERES_ESPECIAIS = [
  {
    id: 'feiwu', aliases: ['fei', 'fei wu', 'ladydragon', 'prodigious', 'renling'],
    nome: 'Fei Wu · Ladydragon', origem: 'Xangai · Prodigious & Renlings',
    poder: 'Transformação nos 8 Animais Virtuosos (Dragão, Águia, Tigre, Serpente, Macaco, Cavalo, Louva-a-Deus e Urso)',
    citacao: 'Justiça, calma, coragem e compaixão guiam cada forma do Prodigious.',
    simbolos: '🐉 🏮 ✦ ⚔ ✧', ornamento: '୨ৎ', icone: '🐉',
    acaoPadrao: 'Fei toca o medalhão do Prodigious enquanto os oito Renlings brilham ao redor em espiral dourada',
    falaPadrao: 'Honro a memória do meu pai e a força dos Renlings — nenhum inocente em Xangai ficará desprotegido!',
    posPadrao: 'Assumindo postura firme de artes marciais, envolve-se em aura carmesim pronta para se transformar em dragão',
    pensPadrao: 'O verdadeiro equilíbrio nasce quando dominamos nossas próprias emoções'
  },
  {
    id: 'eagle', aliases: ['jessica', 'jessica keynes', 'eagle', 'sparrow', 'aguia'],
    nome: 'Jessica Keynes · Eagle', origem: 'Nova York · Caixa Nativo-Americana',
    poder: 'Libertação — remove bloqueios mentais, medos e travas emocionais de qualquer alvo',
    citacao: 'Nenhuma gaiola é forte o bastante para prender quem escolhe voar.',
    simbolos: '🦅 ★ ✦ ✧ ༄', ornamento: '◈', icone: '🦅',
    acaoPadrao: 'Eagle salta do topo de um arranha-céu em Nova York com o bastão girando entre as mãos',
    falaPadrao: 'Liiri, asas da liberdade! Ninguém precisa continuar preso aos próprios medos hoje!',
    posPadrao: 'Pousa com precisão impecável na borda da torre observando toda Manhattan',
    pensPadrao: 'Liberdade verdadeira começa dentro da própria mente'
  },
  {
    id: 'uncanny', aliases: ['aeon', 'uncanny', 'uncanny valley'],
    nome: 'Aeon · Uncanny Valley', origem: 'Nova York · Heróis Unidos',
    poder: 'Tecnologia Quântica, Voo Supersônico, Escaneamento Completo e Imunidade ao Disfarce Quântico',
    citacao: 'Lógica e empatia podem coexistir no mesmo circuito.',
    simbolos: '✧ ◈ ⚡ ★ ∞', ornamento: '◈', icone: '✧',
    acaoPadrao: 'Aeon ativa seus propulsores luminosos e analisa o horizonte com sensores azuis cintilantes',
    falaPadrao: 'Cálculos concluídos: há 100% de chance de protegermos nossos amigos se agirmos unidos.',
    posPadrao: 'Paira suavemente acima da avenida com um sorriso sereno e confiante',
    pensPadrao: 'Mesmo feita de circuitos, aprendi o valor real de uma amizade humana'
  },
  {
    id: 'majestia', aliases: ['majestia', 'olympia', 'olympia hill'],
    nome: 'Olympia Hill · Majestia', origem: 'Nova York · Heróis Unidos',
    poder: 'Força Planetária, Voo Interplanetário, Invulnerabilidade e Sopro Congelante',
    citacao: 'Força existe para erguer os outros, jamais para dominá-los.',
    simbolos: '★ ✦ ✧ ♛ ༄', ornamento: '୨ৎ', icone: '★',
    acaoPadrao: 'Majestia cruza as nuvens em voo dourado deixando um rastro brilhante sobre a cidade',
    falaPadrao: 'Quando a esperança parece distante, basta olhar para o céu — estamos sempre vigilantes.',
    posPadrao: 'Desce com serenidade estendendo a mão em sinal de proteção absoluta',
    pensPadrao: 'Inspirar a nova geração é a maior vitória de qualquer herói'
  },
  {
    id: 'knightowl', aliases: ['knightowl', 'barbara', 'barbara keynes', 'coruja'],
    nome: 'Barbara Keynes · Knightowl', origem: 'Nova York · Heróis Unidos',
    poder: 'Mestria Tática, Artes Marciais de Elite, Gadgets de Investigação e Furtividade Absoluta',
    citacao: 'Na escuridão, a estratégia enxerga o que a pressa ignora.',
    simbolos: '🦉 ❖ 🌙 ✦ ◈', ornamento: '❖', icone: '🦉',
    acaoPadrao: 'Knightowl surge silenciosamente no parapeito iluminado pela lua analisando cada saída possível',
    falaPadrao: 'Nenhum plano inimigo sobrevive a alguém que já previu três movimentos à frente.',
    posPadrao: 'Ajusta a capa sombria e desaparece entre as sombras dos edifícios',
    pensPadrao: 'Disciplina e preparo protegem quem depende de nós'
  },
  {
    id: 'shadybug', aliases: ['shadybug', 'marinette reverso', 'universo reverso'],
    nome: 'Shadybug (Universo Reverso)', origem: 'Especial Paris · Dimensão Paralela',
    poder: 'Talismã Sombrio & Criação Rebelde (evoluindo para esperança verdadeira)',
    citacao: 'Mesmo quem nasceu na sombra pode escolher acender a própria luz.',
    simbolos: '🐞 ❖ ✦ 🌙 ✧', ornamento: '❖', icone: '🐞',
    acaoPadrao: 'Shadybug gira o ioiô escuro sobre os telhados chuvosos enquanto centelhas rubro-negras riscam o ar',
    falaPadrao: 'Eles acharam que a gente nunca ia mudar o destino... pois assistam agora!',
    posPadrao: 'Pousa com atitude desafiadora e um sorriso determinado de quem reescreveu a própria história',
    pensPadrao: 'Não importa de qual universo viemos, importa quem escolhemos ser hoje'
  },
  {
    id: 'clawnoir', aliases: ['clawnoir', 'claw noir', 'adrien reverso'],
    nome: 'Claw Noir (Universo Reverso)', origem: 'Especial Paris · Dimensão Paralela',
    poder: 'Cataclismo Intenso de Combate & Agilidade Sombria',
    citacao: 'Até a destruição pode servir para quebrar correntes injustas.',
    simbolos: '🐾 ❖ ⚡ 🌙 ✦', ornamento: '❖', icone: '🐾',
    acaoPadrao: 'Claw Noir estala as garras energizadas em verde esmeralda saltando entre as gárgulas',
    falaPadrao: 'Cansado de receber ordens da escuridão... hoje quem dita as regras somos nós!',
    posPadrao: 'Gira o bastão metálico com destreza e encara o horizonte sem recuar um passo',
    pensPadrao: 'Liberdade verdadeira vale qualquer batalha'
  },
  {
    id: 'betterfly', aliases: ['betterfly', 'gabriel reverso', 'hesperia'],
    nome: 'Betterfly · Hesperia', origem: 'Especial Paris · Universo Reverso',
    poder: 'Kamikotização — concede poderes heroicos puros a corações cheios de esperança',
    citacao: 'Uma única borboleta de luz pode despertar um herói em qualquer pessoa.',
    simbolos: '🦋 ✦ ✧ ⋆ ༄', ornamento: '୨ৎ', icone: '🦋',
    acaoPadrao: 'Betterfly abre as mãos deixando um Kamiko luminoso branco-azulado voar suavemente pela janela',
    falaPadrao: 'Voe, meu pequeno Kamiko, e dê forças a quem nunca desistiu de acreditar no bem!',
    posPadrao: 'Observa o céu clarear com serenidade e esperança inabalável',
    pensPadrao: 'O poder da Borboleta nasceu para curar, jamais para ferir'
  },
  {
    id: 'ubiquity', aliases: ['ubiquity', 'alya reverso'],
    nome: 'Ubiquity (Universo Reverso)', origem: 'Especial Paris · Dimensão Paralela',
    poder: 'Portais Interdimensionais que conectam realidades paralelas inteiras',
    citacao: 'Entre infinitos universos, a coragem sempre encontra uma ponte.',
    simbolos: '🌀 ✦ ◈ ∞ ✧', ornamento: '◈', icone: '🌀',
    acaoPadrao: 'Ubiquity traça um arco brilhante no espaço abrindo uma janela cintilante para outra dimensão',
    falaPadrao: 'Coordenadas dimensionais alinhadas! Se precisarem de reforço de outro mundo, a porta está aberta!',
    posPadrao: 'Mantém o portal estável com foco absoluto e olhar perspicaz',
    pensPadrao: 'Cada universo guarda uma lição que completa o nosso'
  },
  {
    id: 'suhan', aliases: ['suhan', 'su-han', 'mestre su-han', 'guardiao celestial'],
    nome: 'Mestre Su-Han', origem: 'Templo dos Guardiões · Tibete',
    poder: 'Mirakung-Fu (Artes Marciais Ancestrais capazes de neutralizar portadores de Miraculous sem joias)',
    citacao: 'A mente disciplinada supera qualquer joia mágica.',
    simbolos: '🏮 ⚔ ◈ ✦ ༄', ornamento: '◈', icone: '🏮',
    acaoPadrao: 'Mestre Su-Han salta pelos telhados com leveza impossível e assume a base do Mirakung-Fu',
    falaPadrao: 'Os tempos mudam, jovens guardiões, mas a honra e o foco permanecem eternos.',
    posPadrao: 'Cruza as mãos atrás das costas observando a cidade com respeito renovado',
    pensPadrao: 'A nova geração encontrou caminhos que nem o Templo imaginava'
  },
  {
    id: 'chrysalis', aliases: ['chrysalis', 'lila', 'cerise'],
    nome: 'Chrysalis', origem: 'Nova Portadora Sombria · Paris (Temp. 6)',
    poder: 'Ultrakumas & Manipulação Estratégica nas Sombras',
    citacao: 'Enquanto todos olham para o palco, o verdadeiro jogo acontece nos bastidores.',
    simbolos: '🦋 ❖ ✦ 🌙 ◈', ornamento: '❖', icone: '🦋',
    acaoPadrao: 'Nas sombras de um salão silencioso, uma borboleta púrpura pousa lentamente sobre seus dedos',
    falaPadrao: 'Cada segredo guardado cedo ou tarde vira a peça perfeita no meu tabuleiro...',
    posPadrao: 'Um sorriso frio se desenha antes que as luzes se apaguem por completo',
    pensPadrao: 'Paciência é a arma mais perigosa que existe'
  },
  {
    id: 'mayura', aliases: ['mayura', 'nathalie', 'nathalie sancoeur'],
    nome: 'Mayura · Nathalie Sancoeur', origem: 'Paris · Miraculous do Pavão',
    poder: 'Amokização — dá vida a Sentimonstros colossais moldados por emoções intensas',
    citacao: 'Lealdade absoluta não recua nem diante do próprio limite.',
    simbolos: '🦚 ❖ ✦ ◈ 🌙', ornamento: '୨ৎ', icone: '🦚',
    acaoPadrao: 'Mayura abre o leque azul-escuro e sopra uma pena carregada de energia violeta pelo ar',
    falaPadrao: 'Sinta essa emoção profunda... e desperte para cumprir o seu propósito!',
    posPadrao: 'Fecha o leque com elegância impecável observando o Sentimonstro ganhar forma',
    pensPadrao: 'Frio controle por fora, tempestade silenciosa por dentro'
  },
  {
    id: 'monarch', aliases: ['monarch', 'shadowmoth', 'shadow moth'],
    nome: 'Monarch', origem: 'Paris · Anéis Alliance & Múltiplos Poderes',
    poder: 'Transferência simultânea de múltiplos poderes de Miraculous por meio de Akumas avançados',
    citacao: 'Quando a obsessão vence o medo, nenhum limite parece intransponível.',
    simbolos: '🦋 ❖ ♛ ⚡ ◈', ornamento: '❖', icone: '🦋',
    acaoPadrao: 'Os anéis reluzem em uníssono enquanto a energia de múltiplos conceitos converge na sala escura',
    falaPadrao: 'Transmissão total... hoje Paris conhecerá o verdadeiro peso da minha determinação!',
    posPadrao: 'Ergue o bastão sob a janela circular enquanto centenas de borboletas levantam voo',
    pensPadrao: 'Tudo tem um preço — e eu decidi pagar até o fim'
  },
  {
    id: 'cosmobug', aliases: ['cosmobug', 'cosmo bug', 'astrocat', 'astro cat', 'aquabug', 'icebug'],
    nome: 'Formas Elementais · Cosmo / Aqua / Ice', origem: 'Poções Mágicas do Grimório',
    poder: 'Adaptação Elemental Suprema (Voo Espacial, Respiração Subaquática e Patinação Criogênica)',
    citacao: 'Nem o fundo do oceano, nem o gelo e nem o espaço detêm um coração heroico.',
    simbolos: '🚀 ❄ 🌊 ✦ ★', ornamento: '୨ৎ', icone: '★',
    acaoPadrao: 'Um brilho estelar envolve o traje, revelando asas luminosas e cristais de energia pura',
    falaPadrao: 'Poção ativada! Seja nas estrelas ou sobre o gelo, a missão continua a todo vapor!',
    posPadrao: 'Decola suavemente cortando o céu noturno com um rastro cintilante',
    pensPadrao: 'Os limites só existem até criarmos uma forma nova de superá-los'
  }
];

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function encontrarMiraculousOuPersonagem(termoRaw) {
  const t = norm(termoRaw);
  if (!t) return null;
  if (['chrysalis', 'cerise', 'lila', 'borboleta', 'nooroo'].some(w => t === w || t.includes(w))) {
    return PERSONAGENS_MIRA.find(p => p.kwamiId === 'nooroo');
  }
  let achado = PERSONAGENS_MIRA.find(p =>
    norm(p.id) === t || norm(p.nome).includes(t) ||
    norm(p.heroi).includes(t) || norm(p.miraculous).includes(t) || norm(p.kwamiId) === t
  );
  if (achado) return achado;
  const kw = kwData.kwamis.find(k => norm(k.nome).includes(t) || norm(k.miraculous).includes(t));
  if (kw) {
    return PERSONAGENS_MIRA.find(p => p.kwamiId === kw.id) || {
      id: kw.id, nome: `Portador de ${kw.miraculous}`, heroi: `Herói ${kw.miraculous}`,
      miraculous: kw.miraculous, kwamiId: kw.id, citacao: kw.frase, simbolos: '🦋 ✦ ∞ ✧', icone: '✦'
    };
  }
  return null;
}

function encontrarPoderEspecial(termoRaw) {
  const t = norm(termoRaw);
  if (!t) return null;
  return PODERES_ESPECIAIS.find(p =>
    norm(p.id) === t || norm(p.nome).includes(t) || p.aliases.some(a => norm(a).includes(t) || t.includes(norm(a)))
  ) || null;
}

function sacarDialogoSemRepetir(userId) {
  const decks = loadDB('kwami_dialogos_deck', {});
  if (!Array.isArray(decks[userId]) || decks[userId].length === 0) {
    const idxs = Array.from({ length: dialogos.length }, (_, i) => i);
    for (let i = idxs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
    }
    decks[userId] = idxs;
  }
  const idx = decks[userId].pop();
  saveDB('kwami_dialogos_deck', decks);
  return dialogos[idx];
}

function limparNomePortadorSeguro(bruto) {
  const s = String(bruto || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || /^visitante$/i.test(s)) return '';
  return s.split(/\s+/)[0] || '';
}

function primeiroNomePersonagem(nomeCompleto, fallbackPushName = '') {
  const s = String(nomeCompleto || '').trim();
  if (s && !/^portador$/i.test(s)) {
    return s.split(/[\s(]+/)[0] || s;
  }
  return limparNomePortadorSeguro(fallbackPushName) || 'Portador';
}

function getIdentidade(userId, pushName = null, chatJid = 'global') {
  const dbAll = loadDB('identidades_por_grupo', {});
  const grupo = dbAll[chatJid] || {};
  const unif = resolverJidUnificado(userId);
  const numAlvo = limparNumero(unif || userId);
  const varsAlvo = new Set([
    ...variantesNumeroBR(userId),
    ...variantesNumeroBR(unif),
    ...(numAlvo ? [numAlvo] : [])
  ].filter(Boolean));

  const bateNumero = (k, obj) => {
    const nk = limparNumero(k);
    const ni = limparNumero(obj?.id || '');
    return (nk && varsAlvo.has(nk)) || (ni && varsAlvo.has(ni));
  };

  // 1. Procura na chave unificada ou bruta do grupo atual (migra @lid -> telefone automaticamente!)
  const { reg } = acharOuMigrarRegistro(grupo, userId);
  if (reg) {
    if (pushName && reg.usuarioNome !== pushName) { reg.usuarioNome = pushName; }
    dbAll[chatJid] = grupo;
    saveDB('identidades_por_grupo', dbAll);
    return reg;
  }

  // 2. Procura por número limpo (com/sem 9º dígito BR) dentro do grupo atual
  if (varsAlvo.size > 0) {
    for (const [k, v] of Object.entries(grupo)) {
      if (v && bateNumero(k, v)) {
        if (unif && k !== unif) { grupo[unif] = { ...v, id: unif }; delete grupo[k]; dbAll[chatJid] = grupo; saveDB('identidades_por_grupo', dbAll); }
        return grupo[unif] || v;
      }
    }
  }

  // 3. Fallback cross-grupo: se o portador registrou seu personagem/Kwami em OUTRO grupo (ex: grupo de RP),
  //    o Kwami continua reconhecendo o próprio portador em qualquer chat!
  if (varsAlvo.size > 0) {
    for (const [gKey, gObj] of Object.entries(dbAll)) {
      if (gKey === chatJid || !gObj || typeof gObj !== 'object') continue;
      for (const [k, v] of Object.entries(gObj)) {
        if (v && v.kwamiId && bateNumero(k, v)) {
          return v;
        }
      }
    }
  }

  // 4. Fallback em kwamis_users (!meukwami / !adotarkwami)
  try {
    const kdb = loadDB('kwamis_users', {});
    const kwReg = kdb[unif] || kdb[userId] || Object.entries(kdb).find(([k, x]) => x && bateNumero(k, x))?.[1];
    if (kwReg?.kwamiId) {
      const kwObj = KWAMI_BY_ID.get(String(kwReg.kwamiId).toLowerCase());
      if (kwObj) {
        return {
          id: unif || userId,
          usuarioNome: pushName || kwReg.portador || 'Portador',
          personagem: pushName || kwReg.portador || 'Portador',
          personagemCurto: pushName || kwReg.portador || 'Portador',
          heroi: kwObj.miraculous,
          miraculous: kwObj.miraculous,
          kwamiId: kwObj.id,
          kwamiNome: kwObj.nome
        };
      }
    }
  } catch {}

  return null;
}

function getTodosPortadoresGrupo(chatJid = 'global') {
  const dbAll = loadDB('identidades_por_grupo', {});
  return Object.values(dbAll[chatJid] || {});
}

function salvarIdentidade(userId, usuarioNome, persObj, registradoPor = null, chatJid = 'global') {
  const dbAll = loadDB('identidades_por_grupo', {});
  if (!dbAll[chatJid]) dbAll[chatJid] = {};
  const nomeCurto = primeiroNomePersonagem(persObj.nome);
  const chaveUnif = resolverJidUnificado(userId) || userId;
  dbAll[chatJid][chaveUnif] = {
    id: userId,
    usuarioNome,
    personagem: persObj.nome,
    personagemCurto: nomeCurto,
    heroi: persObj.heroi,
    miraculous: persObj.miraculous,
    kwamiId: persObj.kwamiId,
    citacao: persObj.citacao,
    simbolos: persObj.simbolos,
    icone: persObj.icone,
    registradoPor
  };
  saveDB('identidades_por_grupo', dbAll);

  const kdb = loadDB('kwamis_users', {});
  const kKey = `${chatJid}_${userId}`;
  if (!kdb[kKey]) {
    kdb[kKey] = { portador: persObj.nome, personagem: persObj.nome, kwamiId: persObj.kwamiId, segundoKwamiId: null, energia: 100, vinculo: 60, fome: 90, transformado: false, pocaoAtiva: 'Nenhuma' };
  } else {
    kdb[kKey].kwamiId = persObj.kwamiId;
    kdb[kKey].portador = persObj.nome;
    kdb[kKey].personagem = persObj.nome;
  }
  // Mantem tambem chave legacy para compatibilidade com comandos de cuidado de kwami
  kdb[userId] = { ...kdb[kKey] };
  saveDB('kwamis_users', kdb);
  return dbAll[chatJid][userId];
}

function montarFalaKwamiDoUsuario(userId, pushName, mensagemUsuario = '', kwamiForcadoId = null, chatJid = 'global') {
  const ident = getIdentidade(userId, pushName, chatJid);
  const nomeOficial = ident?.personagemCurto || primeiroNomePersonagem(ident?.personagem) || pushName;
  const kwId = kwamiForcadoId || ident?.kwamiId || 'sass';
  const kw = KWAMI_BY_ID.get(kwId) || kwData.kwamis[0];
  const est = ESTETICA_KWAMI[kw.id] || { simbolos: '🦋 ✦ ∞ ✧', ornamento: '୨ৎ', icone: '🦋', cit: kw.frase };
  const dlg = sacarDialogoSemRepetir(userId);

  const sub = s => String(s)
    .replace(/\{user\}/g, nomeOficial)
    .replace(/\{conceito\}/g, kw.conceito)
    .replace(/\{miraculous\}/g, kw.miraculous)
    .replace(/\{comida\}/g, kw.comida)
    .replace(/\{poder\}/g, kw.poder)
    .replace(/\{frase\}/g, kw.frase);

  let falaFinal = sub(dlg.fala);
  const msgLimpa = String(mensagemUsuario || '').trim();
  // Regras 1 & 6: sem respostas automáticas engessadas por palavras isoladas (comida/objetos)
  if (msgLimpa) {
    falaFinal = sub(dlg.fala);
  }

  const nomeBonito = aplicarFonte(kw.nome, 'boldScript');
  const placa = montarPlacaSimih({
    cabecalho: `${est.icone} ${nomeBonito} · ${estilizarBoldItalic(kw.miraculous)}`,
    subtitulo: `Kwami de ${kw.conceito} · Poder: ${kw.poder}`,
    citacao: est.cit,
    simbolosLinha: est.simbolos,
    ornamento: est.ornamento,
    iconeAcao: est.icone,
    iconeFala: '💬',
    iconePos: '✧',
    iconePens: '💭',
    acao: sub(dlg.acao),
    fala: falaFinal,
    posFala: sub(dlg.pos),
    pensamento: sub(dlg.pens),
    rodape: `${kw.nome} · ${kw.miraculous}`
  });

  return { placa, kw };
}

/**
 * DETECÇÃO NATURAL EM QUALQUER MENSAGEM DO CHAT (SEM PRECISAR DE '!'):
 * 1) Fala de transformação em QUALQUER texto (ex: "oi tudo bem? Tikki transformar, vocês estão bem")
 *    -> Envia GIF/MP4 da pasta assets/transformacoes/<kwami>.mp4/.gif + Placa Simih Épica!
 * 2) Dizer "kwami" (se a pessoa tiver escolhido um Miraculous) OU dizer o nome do Kwami
 *    -> O Kwami responde diretamente com sua Placa Simih super trabalhada!
 */

/**
 * CONVERSA COM IA REAL + PERSONALIDADE AUTÊNTICA DO KWAMI (retorna { placa, kw, usouIA })
 */
async function montarFalaKwamiComIA(userId, pushName, mensagemUsuario = '', kwamiForcadoId = null, chatJid = 'global', optsExtra = {}) {
  const ident = getIdentidade(userId, pushName, chatJid);
  const nomeOficial = (ident?.personagemCurto && !/^portador$/i.test(ident.personagemCurto))
    ? ident.personagemCurto
    : primeiroNomePersonagem(ident?.personagem, pushName);
  const kwId = kwamiForcadoId || ident?.kwamiId || 'sass';
  const kw = KWAMI_BY_ID.get(kwId) || kwData.kwamis[0];
  const est = ESTETICA_KWAMI[kw.id] || { simbolos: '🦋 ✦ ∞ ✧', ornamento: '୨ৎ', icone: '🦋', cit: kw.frase };

  const kdbCheck = loadDB('kwamis_users', {});
  const unifK = resolverJidUnificado(userId) || userId;
  const regCheck = kdbCheck[unifK] || kdbCheck[userId];
  const ehRebelde = Number(regCheck?.vinculo ?? 55) < 30;
  const hojeFome = new Date().toISOString().slice(0, 10);
  const fomeRealDia = (regCheck?.alimentadoNoDia === hojeFome) ? 0 : (regCheck?.fomeDiaStr === hojeFome ? Number(regCheck?.fome ?? 35) : 55);
  if (regCheck && regCheck.alimentadoNoDia !== hojeFome && regCheck.fomeDiaStr !== hojeFome) {
    regCheck.fomeDiaStr = hojeFome;
    regCheck.fome = 55;
    regCheck.saciedade = 45;
    saveDB('kwamis_users', kdbCheck);
  }
  const apelidosUsr = obterApelidosKwami(userId, kw.id);
  const aprendizadoPortador = obterAprendizadosPortador(userId, kw.id);
  const personalidadeCustom = obterPersonalidadeCustomKwami(userId, kw.id);
  const iaRes = await gerarDialogoKwamiIA(kw.id, `${chatJid}_${unifK}`, nomeOficial, mensagemUsuario, {
    rebelde: ehRebelde,
    vinculo: Number(regCheck?.vinculo ?? 55),
    fome: fomeRealDia,
    chatJid,
    apelidoKwami: apelidosUsr[0] || '',
    novoApelidoSalvo: optsExtra.novoApelidoSalvo || '',
    musicaPedida: optsExtra.musicaPedida || '',
    ehAssuntoMusica: Boolean(optsExtra.ehAssuntoMusica || optsExtra.musicaPedida),
    aprendizadoPortador,
    personalidadeCustom,
    mudouPersonalidade: optsExtra.mudouPersonalidade || '',
    resetouPersonalidade: Boolean(optsExtra.resetouPersonalidade)
  });
  const falaBrutaIA = iaRes.fala;
  iaRes.fala = limparTagMusicaDaFala(iaRes.fala);
  iaRes.falaBruta = falaBrutaIA;
  const nomeBonito = aplicarFonte(kw.nome, 'boldScript');

  // Atualiza vínculo automaticamente conforme o TOM da conversa avaliado pela IA!
  const kdb = loadDB('kwamis_users', {});
  if (!kdb[unifK] && kdb[userId]) { kdb[unifK] = kdb[userId]; delete kdb[userId]; }
  if (!kdb[unifK]) {
    kdb[unifK] = { id: unifK, portador: pushName, kwamiId: kw.id, energia: 100, vinculo: 55, fome: 30, saciedade: 70, transformado: false, pocaoAtiva: 'Nenhuma' };
  }
  const antes = Number(kdb[unifK].vinculo ?? 55);
  const delta = Number(iaRes.tomDelta ?? 1);
  const depois = Math.max(0, Math.min(100, antes + delta));
  kdb[unifK].vinculo = depois;
  kdb[unifK].kwamiId = kw.id;
  saveDB('kwamis_users', kdb);

  const sinal = delta >= 0 ? `+${delta}%` : `${delta}%`;
  const iconeVinculo = delta > 0 ? '💚' : (delta < 0 ? '💔' : '◈');
  const avisoKwagatama = (antes < 100 && depois >= 100) ? ' │ ★ 100%! Use !kwagatama!' : '';
  const estagioV = descreverEstagioVinculo(depois);
  const rodapeVinculo = `${kw.nome} · ${iconeVinculo} Vínculo ${sinal} (${depois}% · ${estagioV.icone} ${estagioV.titulo}) — ${iaRes.tomMotivo || 'reagiu ao seu tom'}${avisoKwagatama}`;

  let placa;
  if (kw.id === 'mannoli') {
    // Plaquinha oficial exclusiva da Manno'li (Kwami do Beija-Flor 🌺🪶)!
    placa =
      `🌺𓂃 ࣪˖ ִֶָ 𝑴𝒂𝒏𝒏𝒐'𝒍𝒊 🪶𓆩🩵𓆪\n` +
      `　　　　𓆩 𝑲𝒘𝒂𝒎𝒊 𝒅𝒐 𝑩𝒆𝒊𝒋𝒂-𝑭𝒍𝒐𝒓 𓆪\n\n` +
      `«𓆩🌺𓆪 “𝑨𝒔 𝒂𝒔𝒂𝒔 𝒎𝒂𝒊𝒔 𝒍𝒆𝒗𝒆𝒔 𝒂𝒍𝒄𝒂𝒏𝒄̧𝒂𝒎 𝒐𝒔 𝒄𝒆́𝒖𝒔 𝒎𝒂𝒊𝒔 𝒂𝒍𝒕𝒐𝒔... 𝒃𝒂𝒔𝒕𝒂 𝒔𝒆𝒈𝒖𝒊𝒓 𝒐 𝒃𝒂𝒕𝒆𝒓 𝒅𝒐 𝒄𝒐𝒓𝒂𝒄̧𝒂̃𝒐.” 𓂃 🪶»»\n\n` +
      `　　͝ ⏝ ‿ ︶ ✦ 𓆩 🌺 𓆪 ✦ ︶ ‿ ⏝ ͝\n\n` +
      `╭─ ୨୧ 🌺𓆩🩵𓆪 𝑨𝒄̧𝒂̃𝒐\n` +
      `│ *${iaRes.acao}.*\n` +
      `╰ 𓂃 🪶 ⋆｡˚ (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧\n\n` +
      `╭─ ୨୧ 🫧𓇼 𝑭𝒂𝒍𝒂 🌺\n` +
      `│ “ ${iaRes.fala} ”\n` +
      `╰ 𓂃 🩵 𓏲\n\n` +
      `╭─ ୨୧ ✨𓆩🪶𓆪 𝑨𝒄̧𝒂̃𝒐 𝑷𝒐́𝒔-𝑭𝒂𝒍𝒂\n` +
      `│ *${iaRes.posFala}.*\n` +
      `╰ 𓂃 🌸 𓆩♡𓆪 ( ˘͈ ᵕ ˘͈ )\n\n` +
      `╭─ ୨୧ 𓇣 🩵 𝑷𝒆𝒏𝒔𝒂𝒎𝒆𝒏𝒕𝒐\n` +
      `« _${iaRes.pensamento}._\n` +
      `╰ 𓂃 🌺 🪶»\n\n` +
      `ㅤㅤ𓆩 🌺 𓆪 𓂃 𓈒𓏸 ୨🪶୧ 𓏸𓈒𓂃 𓆩 🩵 𓆪\n\n` +
      `«𓆩✨𓆪 “𝑬𝒏𝒕𝒓𝒆 𝒖𝒎 𝒃𝒂𝒕𝒆𝒓 𝒅𝒆 𝒂𝒔𝒂𝒔 𝒆 𝒐𝒖𝒕𝒓𝒐, 𝒂 𝒎𝒂𝒈𝒊𝒂 𝒂𝒄𝒐𝒏𝒕𝒆𝒄𝒆.” 𓂃 🌺 ✧»»\n` +
      `_${rodapeVinculo}_`;
  } else {
    placa = montarPlacaSimih({
      cabecalho: `${est.icone} ${nomeBonito} · ${estilizarBoldItalic(kw.miraculous)}`,
      subtitulo: `Kwami de ${kw.conceito} · Poder: ${kw.poder}`,
      citacao: est.cit,
      simbolosLinha: est.simbolos,
      ornamento: est.ornamento,
      iconeAcao: est.icone,
      iconeFala: '💬',
      iconePos: '✧',
      iconePens: '💭',
      acao: iaRes.acao,
      fala: iaRes.fala,
      posFala: iaRes.posFala,
      pensamento: iaRes.pensamento,
      rodape: rodapeVinculo,
      chatJid
    });
  }

  return { placa, kw, usouIA: iaRes.usouIA, vinculo: depois, tomDelta: delta };
}

async function detectarGatilhoKwamiOuTransformacao(sock, from, msg, sender, pushName, texto) {
  if (!texto || texto.length > 500) return false;
  const textoNorm = norm(texto);
  if (!textoNorm) return false;

  const ident = getIdentidade(sender, pushName, from);
  const nomePortador = ident?.personagem || pushName;

  // 0. DETECÇÃO NATURAL DE RP: "CALADO KWAMI!" / "CALA A BOCA KWAMI" / "CONGELO O KWAMI" -> DERRUBA VÍNCULO E REAGE!
  if (/\b(calad[oa]\s+kwami|cala\s+a\s+boca\s+kwami|imobiliz\w*\s+(?:o\s+)?kwami|congel\w*\s+(?:o\s+)?kwami)\b/i.test(textoNorm)) {
    const { handleKwamiV22 } = require('./kwamiV22');
    return await handleKwamiV22('caladokwami', { sock, from, msg, sender, pushName, args: [], texto });
  }

  // 1A. GATILHO DE TRANSFORMAÇÃO EM PT-BR (BLOQUEIA SE O KWAMI ESTIVER EM REBELIÃO <30% OU IMOBILIZADO!)
  for (const gt of GATILHOS_TRANSFORMACAO) {
    if (gt.frases.some(fr => textoNorm.includes(fr))) {
      const kw = KWAMI_BY_ID.get(gt.kwamiId);
      try {
        const { getIdentidadeKwami } = require('./kwamiV22');
        const { st: stKw, rebelde } = getIdentidadeKwami(sender, pushName, from);
        if (rebelde || (stKw.imobilizadoAte && stKw.imobilizadoAte > Date.now())) {
          const placaRecusa = montarPlacaSimih({
            cabecalho: `💢 ${aplicarFonte(kw.nome, 'boldScript')} · Recusou Transformar!`,
            subtitulo: `Vínculo: ${stKw.vinculo}% · MODO REBELIÃO ATIVO`,
            simbolosLinha: '💢 ❄️ 💔 ⚡',
            ornamento: '୨ৎ', iconeAcao: '💢', iconeFala: '💬', iconePos: '⚡', iconePens: '💭',
            acao: `${kw.nome} se afasta da joia de ${kw.miraculous} e cruza os bracinhos recusando entrar`,
            fala: stKw.imobilizadoAte > Date.now()
              ? `Você acabou de me imobilizar e agora quer que eu te transforme, ${nomePortador}?! Nem pensar!`
              : `Esquece, ${nomePortador}! Nosso vínculo está em *${stKw.vinculo}%* (abaixo de 30%). Enquanto você não me tratar direito, eu NÃO entro nessa joia!`,
            posFala: `A joia de ${kw.miraculous} apaga o brilho deixando ${nomePortador} sem transformação`,
            pensamento: `Respeito vem antes de qualquer poder!`,
            rodape: `Recupere o vínculo (30%+) com !pedirdesculpa, !carinho ou !prepararrefeicao!`
          });
          await enviarComMidiaKwami(sock, from, msg, kw.id, placaRecusa);
          return true;
        }
      } catch {}
      const est = ESTETICA_KWAMI[gt.kwamiId] || { simbolos: '✦ ✧ ∞ ⋆', ornamento: '୨ৎ', icone: '✦', cit: kw?.frase || '' };

      const placaTrans = montarPlacaSimih({
        cabecalho: `${est.icone} ${aplicarFonte('Transformação', 'boldScript')} · ${estilizarBoldItalic(gt.heroi)}`,
        subtitulo: `Miraculous de ${kw.miraculous} · ${kw.conceito}`,
        citacao: kw.frase,
        simbolosLinha: est.simbolos,
        ornamento: est.ornamento,
        iconeAcao: est.icone,
        iconeFala: '⚡',
        iconePos: '✦',
        iconePens: '💭',
        acao: `${kw.nome} mergulha em espiral luminosa na joia de ${kw.miraculous} enquanto uma onda de energia envolve ${nomePortador}`,
        fala: `${kw.frase.toUpperCase()} — ${gt.heroi} pronto(a) para entrar em ação!`,
        posFala: `O traje cintilante se completa sob um clarão mágico e ${gt.heroi} assume posição heroica`,
        pensamento: `Com ${kw.nome} e o poder de ${kw.poder}, Paris pode contar comigo`,
        rodape: `Destransformar: "${kw.fraseDes || `${kw.nome}, desligar!`}"`
      });

      const gifPath = path.join(TRANS_DIR, `${kw.id}.gif`);
      await enviarGifOuImagem(sock, from, msg, gifPath, placaTrans);
      return true;
    }
  }

  // 1B. GATILHO DE DESTRANSFORMAÇÃO EM PT-BR (em qualquer lugar da mensagem!)
  for (const gd of GATILHOS_DESTRANSFORMACAO) {
    if (gd.frases.some(fr => textoNorm.includes(fr))) {
      const kw = KWAMI_BY_ID.get(gd.kwamiId);
      const est = ESTETICA_KWAMI[gd.kwamiId] || { simbolos: '✦ ✧ ∞ ⋆', ornamento: '୨ৎ', icone: '✦', cit: kw?.fraseDes || '' };

      const placaDes = montarPlacaSimih({
        cabecalho: `${est.icone} ${aplicarFonte('Destransformação', 'boldScript')} · ${estilizarBoldItalic(nomePortador)}`,
        subtitulo: `${kw.nome} retorna da joia de ${kw.miraculous}`,
        citacao: kw.fraseDes || `${kw.nome}, desligar!`,
        simbolosLinha: est.simbolos,
        ornamento: est.ornamento,
        iconeAcao: est.icone,
        iconeFala: '🌙',
        iconePos: '✧',
        iconePens: '💭',
        acao: `Um clarão suave percorre o traje de ${gd.heroi}, dissolvendo a magia enquanto ${kw.nome} surge flutuando cansadinho(a) ao lado de ${nomePortador}`,
        fala: `${kw.fraseDes || `${kw.nome}, desligar!`} — Missão cumprida! Hora de descansar e comer ${kw.comida}!`,
        posFala: `${nomePortador} segura ${kw.nome} nas mãos com cuidado em um cantinho seguro longe de olhares curiosos`,
        pensamento: `Identidade protegida — agora é recarregar as energias de ${kw.nome}`,
        rodape: `Transformar: "${kw.frase}"`
      });

      await enviarComMidiaKwami(sock, from, msg, kw.id, placaDes);
      return true;
    }
  }

  // 2. RESPOSTA APENAS AO PORTADOR + APENAS SE CHAMAR PELO NOME DO SEU KWAMI!
  const unifSender = resolverJidUnificado(sender) || sender;
  const mUnw = desembrulhar(msg.message);
  const qId = mUnw?.extendedTextMessage?.contextInfo?.stanzaId;
  const replyInfo = qId ? msgIdParaKwami.get(qId) : null;

  const executarConversaKwamiCompleta = async (alvoKwId) => {
    // COOLDOWN DE 10 SEGUNDOS PARA FALAR COM KWAMI (evita flood e protege cota da IA!)
    const cdKey = `${from}:${unifSender}`;
    const agoraCd = Date.now();
    const ultFala = kwamiCooldown10s.get(cdKey) || 0;
    if (agoraCd - ultFala < 10000) {
      await sock.sendMessage(from, { react: { text: '⏳', key: msg.key } }).catch(() => {});
      return true;
    }
    kwamiCooldown10s.set(cdKey, agoraCd);
    if (kwamiCooldown10s.size > 400) kwamiCooldown10s.delete(kwamiCooldown10s.keys().next().value);
    const alvoKwObj = KWAMI_BY_ID.get(alvoKwId) || kwData.kwamis[0];
    // 1. Apelido natural ("Orikko eu vou te apelidar de Ori okay?")
    const pedidoApelido = detectarPedidoApelidoNatural(texto);
    const novoApelidoSalvo = pedidoApelido ? salvarApelidoKwami(sender, alvoKwId, pedidoApelido) : '';

    // 2. Aprendizado contínuo sobre o portador (NÃO muda a personalidade fixa!)
    const fatoAprendido = extrairAprendizadoNatural(texto);
    if (fatoAprendido) salvarAprendizadoPortador(sender, alvoKwId, fatoAprendido);

    // 3. Mudança de personalidade SÓ se pedir explicitamente + Reset instantâneo!
    let mudouPersonalidade = '';
    let resetouPersonalidade = false;
    if (detectarPedidoResetPersonalidade(texto)) {
      resetarPersonalidadeCustomKwami(sender, alvoKwId);
      resetouPersonalidade = true;
    } else {
      const novaPers = detectarPedidoMudancaPersonalidade(texto);
      if (novaPers) {
        mudouPersonalidade = salvarPersonalidadeCustomKwami(sender, alvoKwId, novaPers) || '';
      }
    }

    // 4. Auto-DJ Musical: QUALQUER coisa a ver com música já prepara o MP3 completo!
    const infoMus = detectarAssuntoMusical(texto, alvoKwObj?.nome || '');

    await sock.sendMessage(from, {
      react: { text: infoMus.ehMusica ? '🔊' : getEmojiKwami(alvoKwId), key: msg.key }
    }).catch(() => {});

    const { placa, kw, iaRes } = await montarFalaKwamiComIA(sender, pushName, texto, alvoKwId, from, {
      novoApelidoSalvo,
      musicaPedida: infoMus.query,
      ehAssuntoMusica: infoMus.ehMusica,
      mudouPersonalidade,
      resetouPersonalidade
    });

    const mencoesMsg = mUnw?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const sent = await enviarComMidiaKwami(sock, from, msg, kw.id, placa, null, {
      mood: iaRes?.mood || 'feliz',
      mentions: mencoesMsg.length ? mencoesMsg : undefined
    });
    if (sent?.key?.id) {
      msgIdParaKwami.set(sent.key.id, { kwamiId: kw.id, sender: unifSender });
      if (msgIdParaKwami.size > 300) msgIdParaKwami.delete(msgIdParaKwami.keys().next().value);
    }

    // 5. Dispara ações interativas reais (MP3 completo pra qualquer música, voz PTT, enquete, figurinha/brat, dado/sorteio, alimentação!)
    executarAcoesInterativasKwamiPosFala({
      sock,
      from,
      msg,
      sender,
      kw,
      falaKwami: iaRes?.fala || '',
      falaBruta: iaRes?.falaBruta || iaRes?.fala || '',
      textoUsuario: texto,
      musicaPedida: infoMus.query,
      ehAssuntoMusica: infoMus.ehMusica,
      mood: iaRes?.mood || 'feliz'
    }).catch(() => {});

    return true;
  };

  if (replyInfo) {
    const donoReplyUnif = resolverJidUnificado(replyInfo.sender) || replyInfo.sender;
    const sVarsR = new Set([...variantesNumeroBR(unifSender), ...variantesNumeroBR(sender)]);
    const dVarsR = [...variantesNumeroBR(donoReplyUnif), ...variantesNumeroBR(replyInfo.sender)];
    if (donoReplyUnif !== unifSender && !dVarsR.some(v => sVarsR.has(v))) {
      return false;
    }
    return await executarConversaKwamiCompleta(replyInfo.kwamiId);
  }

  if (ident && ident.kwamiId) {
    const meuKw = KWAMI_BY_ID.get(ident.kwamiId);
    const palavras = textoNorm.split(/[^a-z0-9]+/).filter(Boolean);
    const apelidosSalvos = meuKw ? obterApelidosKwami(sender, meuKw.id) : [];
    const nomesExatos = meuKw ? [...new Set([
      norm(meuKw.nome),
      norm(meuKw.nome).replace(/[^a-z0-9]/g, ''),
      norm(meuKw.id),
      ...apelidosSalvos.map(a => norm(a)),
      ...apelidosSalvos.map(a => norm(a).replace(/[^a-z0-9]/g, ''))
    ].filter(x => x && x.length >= 2))] : [];
    const textoSemApos = textoNorm.replace(/['’`]/g, '');
    const palavrasLimpas = textoSemApos.split(/[^a-z0-9]+/).filter(Boolean);
    if (meuKw && nomesExatos.some(n => palavras.includes(n) || palavrasLimpas.includes(n))) {
      console.log(`🦋 [KWAMI CHAMADO] ${meuKw.nome} acionado pelo portador ${ident.personagemCurto || pushName} (${unifSender})`);
      return await executarConversaKwamiCompleta(meuKw.id);
    }
  }

  return false;
}

async function enviarFalaKwamiAuto(sock, from, msg, sender, pushName) {
  const { placa, kw } = await montarFalaKwamiComIA(sender, pushName, 'Oi, apareci pra conversar um pouquinho!', null, from);
  const sent = await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
  if (sent?.key?.id) msgIdParaKwami.set(sent.key.id, { kwamiId: kw.id, sender });
}

// verificarAdmin importado de personalizar.js (@lid + @s.whatsapp.net)

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  if (m.viewOnceMessageV2Extension?.message) m = m.viewOnceMessageV2Extension.message;
  if (m.documentWithCaptionMessage?.message) m = m.documentWithCaptionMessage.message;
  return m;
}

const ALL_IDENTIDADE_COMMANDS = [
  'escolhermiraculous', 'escolherpersonagem', 'meumiraculous', 'meupersonagem',
  'listapersonagens', 'portadores', 'registrarmiraculous', 'removermiraculous',
  'conversarkwami', 'falarkwami', 'kwamidialogo', 'interpretar', 'minhaplaca',
  'placapoder', 'listapoderes', 'setgiftransformacao', 'setfotokwami', 'resetfotokwami', 'entregarmiraculous', 'aceitarmiraculous', 'devolvermiraculous', 'juramentoladybug', 'caixaoficial'
];

async function handleIdentidade(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_IDENTIDADE_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();


  // ==================== 0. ENTREGA OFICIAL DE MIRACULOUS COM SAUDAÇÃO DA LADYBUG! ====================
  if (cmd === 'entregarmiraculous') {
    const alvoJid = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant;
    const termoLimpo = textoArg.replace(/@\d+/g, '').trim();
    const pers = encontrarMiraculousOuPersonagem(termoLimpo);

    if (!alvoJid || !pers) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Entregar Miraculous · Guardiã Ladybug',
          'Marque ou responda quem receberá a caixa e diga qual Miraculous entregar!\n\n' +
          '› *Exemplo:*\n• *!entregarmiraculous @amigo cobra*\n• *!entregarmiraculous @amiga raposa*\n• *!entregarmiraculous @amigo tartaruga*\n\n' +
          '✦ A pessoa recebe a saudação oficial da Ladybug e pode aceitar com *!aceitarmiraculous*!'
        )
      }, { quoted: msg });
      return true;
    }

    const kw = KWAMI_BY_ID.get(pers.kwamiId) || kwData.kwamis[0];
    const pendentes = loadDB('miraculous_entregas_pendentes', {});
    if (!pendentes[from]) pendentes[from] = {};
    pendentes[from][alvoJid] = {
      alvoJid,
      entreguePor: pushName,
      entreguePorJid: sender,
      pers,
      ts: Date.now()
    };
    saveDB('miraculous_entregas_pendentes', pendentes);

    const nomePersCurto = primeiroNomePersonagem(pers.nome);
    const saudacaoLadybug = montarPlacaSimih({
      cabecalho: `🐞 ${aplicarFonte('Ladybug', 'boldScript')} · ${estilizarBoldItalic('Guardiã da Caixa')}`,
      subtitulo: `Entrega Oficial · Miraculous de ${pers.miraculous}`,
      citacao: 'Um verdadeiro herói usa o poder para proteger quem precisa.',
      simbolosLinha: '🐞 ✦ 🎁 ✧ 🎀',
      ornamento: '୨ৎ',
      iconeAcao: '🐞',
      iconeFala: '💎',
      iconePos: '✦',
      iconePens: '💭',
      acao: `Ladybug pousa suavemente diante de @${alvoJid.split('@')[0]} e estende a pequena caixa octogonal preta com detalhes vermelhos da Caixa dos Miraculous`,
      fala: `${nomePersCurto}, este é o Miraculous do(a) ${pers.miraculous}, que concede o poder da ${kw.conceito}. Você o usará para o bem maior. Quando a missão terminar, você devolverá o Miraculous para mim. Posso confiar em você?`,
      posFala: `Ao abrir a caixa, um feixe luminoso desperta ${kw.nome} diante de @${alvoJid.split('@')[0]}`,
      pensamento: `Sei que fiz a escolha certa — Paris precisa do coração de ${nomePersCurto} hoje`,
      rodape: `Responda com !aceitarmiraculous para aceitar o juramento!`
    });

    const card = await gerarCardKwami(kw, { personagem: pers.nome, energia: 100, vinculo: 75 });
    await sock.sendMessage(from, {
      image: card,
      caption: saudacaoLadybug,
      mentions: [alvoJid]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'aceitarmiraculous') {
    const pendentes = loadDB('miraculous_entregas_pendentes', {});
    const pend = pendentes[from]?.[sender];
    if (!pend) {
      await sock.sendMessage(from, {
        text: decorarNatal('Aceitar Miraculous', '◈ Você não tem nenhuma entrega pendente da Ladybug neste grupo!\n› Peça para alguém usar *!entregarmiraculous @você <miraculous>* ou escolha direto com *!escolhermiraculous <nome>*.')
      }, { quoted: msg });
      return true;
    }

    const reg = salvarIdentidade(sender, pushName, pend.pers, pend.entreguePor, from);
    delete pendentes[from][sender];
    saveDB('miraculous_entregas_pendentes', pendentes);

    const kw = KWAMI_BY_ID.get(reg.kwamiId) || kwData.kwamis[0];
    const cap = decorarNatal(
      `Juramento Aceito · ${reg.heroi}!`,
      `✦ @${sender.split('@')[0]} aceitou a caixa das mãos da Guardiã e agora é oficialmente *${reg.personagem}* (*${reg.heroi}*)!\n\n` +
      `◈ *Miraculous:* ${reg.miraculous}\n` +
      `🦋 *Kwami:* ${kw.nome} (${kw.conceito})\n` +
      `✦ *Transformar:* “${kw.frase}”\n` +
      `◈ *Destransformar:* “${kw.fraseDes || `${kw.nome}, desligar!`}”\n\n` +
      `› Agora *${kw.nome}* vai te chamar de *${reg.personagemCurto}* sempre que você falar *"kwami"* ou *"${kw.nome}"*!`
    );
    await enviarComMidiaKwami(sock, from, msg, kw.id, cap);
    return true;
  }

  if (cmd === 'devolvermiraculous') {
    const dbAll = loadDB('identidades_por_grupo', {});
    const reg = dbAll[from]?.[sender];
    if (!reg) {
      await sock.sendMessage(from, { text: decorarNatal('Devolver Miraculous', '◈ Você não está portando nenhum Miraculous neste grupo no momento.') }, { quoted: msg });
      return true;
    }
    const kw = KWAMI_BY_ID.get(reg.kwamiId);
    delete dbAll[from][sender];
    saveDB('identidades_por_grupo', dbAll);

    const placaDev = montarPlacaSimih({
      cabecalho: `🐞 ${aplicarFonte('Devolução à Caixa', 'boldScript')} · ${estilizarBoldItalic(reg.miraculous)}`,
      subtitulo: `Juramento Cumprido · ${reg.personagem}`,
      citacao: 'Obrigado por proteger Paris mais uma vez.',
      simbolosLinha: '🐞 ✦ 🎁 ✧ ∞',
      ornamento: '୨ৎ',
      iconeAcao: '🎁',
      iconeFala: '🐞',
      iconePos: '✦',
      iconePens: '💭',
      acao: `${reg.personagem} retira a joia de ${reg.miraculous}, se despede de ${kw?.nome || 'seu Kwami'} e entrega a caixa fechada de volta para Ladybug`,
      fala: `Obrigado pela confiança, Ladybug! Promessa cumprida — aqui está o Miraculous do(a) ${reg.miraculous} em segurança.`,
      posFala: `Ladybug sorri agradecida e guarda a joia de volta na Caixa dos Miraculous`,
      pensamento: `Sempre que Paris precisar, estarei pronto para ajudar de novo`
    });
    await sock.sendMessage(from, { text: placaDev }, { quoted: msg });
    return true;
  }

  if (cmd === 'juramentoladybug') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Juramento Oficial da Guardiã Ladybug',
        `«🐞 “_[Nome], este é o Miraculous do(a) [Animal], que concede o poder da [Conceito]. Você o usará para o bem maior. Quando o trabalho terminar, você devolverá o Miraculous para mim. Posso confiar em você?_” 🐞»\n\n` +
        `› Para entregar de verdade para alguém do grupo, use:\n*!entregarmiraculous @pessoa cobra*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'caixaoficial') {
    const tomados = getTodosPortadoresGrupo(from);
    const mapKw = new Map(tomados.map(t => [t.kwamiId, t]));
    const mentions = tomados.map(t => t.id).filter(Boolean);
    const linhas = PERSONAGENS_MIRA.map(p => {
      const dono = mapKw.get(p.kwamiId);
      return dono
        ? `│🔒│ ${p.icone} *${p.miraculous}* (${p.heroi}) — @${dono.id.split('@')[0]}`
        : `│✦│ ${p.icone} *${p.miraculous}* (${p.nome}) — _Livre na Caixa_`;
    }).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('Caixa dos Miraculous · Este Grupo', `${linhas}\n\n› Entregue com *!entregarmiraculous @pessoa <miraculous>* ou escolha com *!escolhermiraculous <nome>*!`),
      mentions
    }, { quoted: msg });
    return true;
  }

  // ==================== 1. PLACAS DE PERSONAGENS COM PODERES FORA DA CAIXA CHINESA ====================
  if (cmd === 'listapoderes') {
    const linhas = PODERES_ESPECIAIS.map(p => `│♪│ ${p.icone} *!placapoder ${p.id}* — *${p.nome}* _(${p.origem})_`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Personagens com Poderes Especiais',
        `${linhas}\n\n› Gere a placa enfeitada pronta ou personalizada:\n• *!placapoder feiwu*\n• *!placapoder feiwu Ação | Fala | Pós-Fala | Pensamento*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'placapoder') {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Placa de Poderes Especiais (Fora da Caixa Chinesa)',
          'Escolha um personagem como *Fei Wu (Ladydragon)*, *Eagle*, *Uncanny Valley*, *Majestia*, *Knightowl*, *Shadybug*, *Claw Noir*, *Betterfly*, *Ubiquity*, *Su-Han*, *Chrysalis*, *Mayura*, *Monarch* ou *Cosmobug*!\n\n› Exemplos:\n• *!placapoder feiwu*\n• *!placapoder eagle Ação | Fala | Pós-Fala | Pensamento*\n• *!listapoderes* (ver todos)'
        )
      }, { quoted: msg });
      return true;
    }

    const primeiroToken = textoArg.split('|')[0].trim();
    const palavrasInicio = primeiroToken.split(/\s+/);
    let pers = encontrarPoderEspecial(palavrasInicio[0]);
    let restoTexto = palavrasInicio.slice(1).join(' ');
    if (!pers && palavrasInicio.length >= 2) {
      pers = encontrarPoderEspecial(palavrasInicio.slice(0, 2).join(' '));
      restoTexto = palavrasInicio.slice(2).join(' ');
    }
    if (!pers) pers = encontrarPoderEspecial(primeiroToken);

    if (!pers) {
      await sock.sendMessage(from, {
        text: decorarNatal('Personagem Não Encontrado', 'Não achei esse personagem especial! Use *!listapoderes* para ver todos (Fei Wu, Eagle, Uncanny, Majestia, Shadybug, Claw Noir, Betterfly, Su-Han, Chrysalis...).')
      }, { quoted: msg });
      return true;
    }

    const restoCompleto = [restoTexto, ...textoArg.split('|').slice(1)].join('|').trim();
    const partes = restoCompleto ? restoCompleto.split('|').map(x => x.trim()).filter(Boolean) : [];

    const placa = montarPlacaSimih({
      cabecalho: `${pers.icone} ${aplicarFonte(pers.nome.split(' · ')[0], 'boldScript')}${pers.nome.includes(' · ') ? ' · ' + estilizarBoldItalic(pers.nome.split(' · ')[1]) : ''}`,
      subtitulo: `${pers.origem} · ${pers.poder.slice(0, 52)}`,
      citacao: pers.citacao,
      simbolosLinha: pers.simbolos,
      ornamento: pers.ornamento,
      iconeAcao: pers.icone,
      iconeFala: '💬',
      iconePos: '✧',
      iconePens: '💭',
      acao: partes[0] || pers.acaoPadrao,
      fala: partes[1] || pers.falaPadrao,
      posFala: partes[2] || pers.posPadrao,
      pensamento: partes[3] || pers.pensPadrao,
      rodape: pers.origem
    });

    await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  // ==================== 2. TROCAR GIF DE TRANSFORMAÇÃO DIRETO NO WHATSAPP ====================
  if (cmd === 'setgiftransformacao') {
    const kwAlvo = norm(args[0] || '');
    const kw = KWAMI_BY_ID.get(kwAlvo);
    const m = desembrulhar(msg.message);
    const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
    const vidObj = m?.videoMessage || quoted?.videoMessage;
    const imgObj = m?.imageMessage || quoted?.imageMessage;

    if (!kw || (!vidObj && !imgObj)) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Trocar GIF de Transformação',
          'Responda um *GIF/vídeo curto* informando o nome do Kwami!\n› Exemplos:\n• *!setgiftransformacao tikki*\n• *!setgiftransformacao sass*\n• *!setgiftransformacao plagg*\n\n◈ Kwamis: tikki, plagg, sass, trixx, wayzz, pollen, nooroo, duusu, kaalki, fluff, longg, mullo, roarr, barkk, daizzi, stompp, ziggy, xuppu, orikko, liiri'
        )
      }, { quoted: msg });
      return true;
    }

    const mediaObj = vidObj || imgObj;
    const mediaTipo = vidObj ? 'video' : 'image';
    const ext = vidObj ? 'mp4' : 'gif';
    const stream = await downloadContentFromMessage(mediaObj, mediaTipo);
    let buf = Buffer.from([]);
    for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);

    const dest = path.join(TRANS_DIR, `${kw.id}.${ext}`);
    fs.writeFileSync(dest, buf);
    await sock.sendMessage(from, {
      text: decorarNatal('GIF de Transformação Salvo!', `✦ Novo GIF/vídeo de *${kw.nome}* salvo em \`assets/transformacoes/${kw.id}.${ext}\`!\n› Agora basta dizer *"${kw.frase}"* em qualquer frase do chat para testar!`)
    }, { quoted: msg });
    return true;
  }


  // ==================== 2B. TROCAR GIF/FOTO DO PERFIL & FALA DO KWAMI (100% CORRIGIDO!) ====================
  if (cmd === 'resetfotokwami') {
    const identUser = getIdentidade(sender, pushName, from);
    let kw = args[0] ? KWAMI_BY_ID.get(norm(args[0])) : (identUser?.kwamiId ? KWAMI_BY_ID.get(identUser.kwamiId) : null);
    if (!kw) {
      await sock.sendMessage(from, { text: decorarNatal('Resetar Foto do Kwami', 'Informe o Kwami! Ex: *!resetfotokwami sass*') }, { quoted: msg });
      return true;
    }
    limparMidiaCustomKwami(kw.id);
    await sock.sendMessage(from, { text: decorarNatal('Foto do Kwami Restaurada', `✦ A foto personalizada de *${kw.nome}* foi removida e voltou à galeria oficial!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setfotokwami') {
    const identUser = getIdentidade(sender, pushName, from);
    let kw = null;
    if (args[0]) {
      const argLimpo = norm(args.join(' '));
      kw = KWAMI_BY_ID.get(argLimpo);
      if (!kw) {
        const ach = encontrarMiraculousOuPersonagem(argLimpo);
        if (ach) kw = KWAMI_BY_ID.get(ach.kwamiId);
      }
    } else if (identUser?.kwamiId) {
      kw = KWAMI_BY_ID.get(identUser.kwamiId);
    }

    const m = desembrulhar(msg.message);
    const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
    const fontes = [m, quoted].filter(Boolean);

    let mediaObj = null;
    let mediaTipo = null;
    let ehAnimado = false;

    for (const f of fontes) {
      if (f.videoMessage) { mediaObj = f.videoMessage; mediaTipo = 'video'; ehAnimado = true; break; }
      if (f.imageMessage) { mediaObj = f.imageMessage; mediaTipo = 'image'; ehAnimado = false; break; }
      if (f.stickerMessage) { mediaObj = f.stickerMessage; mediaTipo = 'sticker'; ehAnimado = Boolean(f.stickerMessage.isAnimated); break; }
      if (f.documentMessage && /^(image|video)\//i.test(f.documentMessage.mimetype || '')) {
        mediaObj = f.documentMessage;
        mediaTipo = 'document';
        ehAnimado = /gif|video/i.test(f.documentMessage.mimetype || '');
        break;
      }
    }

    if (!kw || !mediaObj) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Definir Foto ou GIF do Kwami',
          'Envie ou *responda* uma *foto*, *GIF*, *vídeo curto* ou *figurinha* com:\n' +
          '› *!setfotokwami* _(troca a do seu próprio Kwami!)_\n' +
          '› *!setfotokwami tikki* _(ou sass, plagg, nooroo, borboleta, cobra...)_\n\n' +
          '◈ Kwamis: tikki, plagg, sass, trixx, wayzz, pollen, nooroo, duusu, kaalki, fluff, longg, mullo, roarr, barkk, daizzi, stompp, ziggy, xuppu, orikko, liiri'
        )
      }, { quoted: msg });
      return true;
    }

    try {
      const stream = await downloadContentFromMessage(mediaObj, mediaTipo);
      let buf = Buffer.from([]);
      for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
      if (!buf.length) throw new Error('Arquivo vazio recebido.');

      // v20: limpa mídias custom antigas e salva em KWAMIS_CUSTOM_DIR (prioridade 100% em TODOS os comandos!)
      limparMidiaCustomKwami(kw.id);

      if (ehAnimado) {
        const destMp4 = path.join(KWAMIS_CUSTOM_DIR, `${kw.id}.mp4`);
        const destJpg = path.join(KWAMIS_CUSTOM_DIR, `${kw.id}.jpg`);
        const tmpIn = path.join(KWAMIS_CUSTOM_DIR, `tmp_${kw.id}_${Date.now()}.${mediaTipo === 'sticker' ? 'webp' : 'mp4'}`);
        fs.writeFileSync(tmpIn, buf);
        try {
          if (comandoExiste('ffmpeg')) {
            await rodarBinarioSeguro('ffmpeg', [
              '-nostdin', '-y', '-i', tmpIn, '-an', '-t', '10',
              '-movflags', '+faststart', '-pix_fmt', 'yuv420p',
              '-vf', 'scale=min(480\\,iw):-2,scale=trunc(iw/2)*2:trunc(ih/2)*2',
              '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', destMp4
            ], 25000);
            // Extrai frame 1 como .jpg para atualizar também o Card Gráfico do Kwami!
            await rodarBinarioSeguro('ffmpeg', [
              '-nostdin', '-y', '-i', destMp4, '-vframes', '1', destJpg
            ], 12000).catch(() => {});
          } else {
            fs.writeFileSync(destMp4, buf);
          }
        } finally {
          try { if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn); } catch {}
        }
      } else {
        const destJpg = path.join(KWAMIS_CUSTOM_DIR, `${kw.id}.jpg`);
        if ((mediaTipo === 'sticker' || mediaTipo === 'document') && comandoExiste('ffmpeg')) {
          const tmpIn = path.join(KWAMIS_CUSTOM_DIR, `tmp_${kw.id}_${Date.now()}.bin`);
          fs.writeFileSync(tmpIn, buf);
          try {
            await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', tmpIn, '-vframes', '1', destJpg], 15000);
          } catch {
            fs.writeFileSync(destJpg, buf);
          } finally {
            try { if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn); } catch {}
          }
        } else {
          fs.writeFileSync(destJpg, buf);
        }
      }

      // Envia uma PRÉVIA imediata com a nova mídia salva!
      await enviarComMidiaKwami(
        sock, from, msg, kw.id,
        decorarNatal(
          `Nova Mídia de ${kw.nome} Salva!`,
          `✦ ${ehAnimado ? 'GIF animado' : 'Foto'} de *${kw.nome}* atualizado(a) com sucesso!\n› Agora sempre que *${kw.nome}* falar ou aparecer em *!meumiraculous* / *!meukwami*, essa nova mídia será usada!`
        )
      );
    } catch (err) {
      await sock.sendMessage(from, {
        text: decorarNatal('Erro em !setfotokwami', `✕ Não consegui salvar a mídia: ${err.message}`)
      }, { quoted: msg });
    }
    return true;
  }

  // ==================== 3. LISTAR / ESCOLHER / REGISTRAR MIRACULOUS ====================
  if (cmd === 'listapersonagens') {
    const linhas = PERSONAGENS_MIRA.map(p => {
      const kw = KWAMI_BY_ID.get(p.kwamiId);
      return `│♪│ ${p.icone} *${p.nome}* (${p.heroi}) — *${p.miraculous}* · Kwami: _${kw?.nome || p.kwamiId}_`;
    }).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Personagens & Miraculous',
        `${linhas}\n\n› Escolha com *!escolhermiraculous cobra* ou *!escolherpersonagem luka*.\n› Depois basta escrever *"kwami"* ou o nome do seu Kwami no chat pra conversar direto!`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'escolhermiraculous' || cmd === 'escolherpersonagem') {
    const pers = encontrarMiraculousOuPersonagem(textoArg);
    if (!pers) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Escolher Miraculous / Personagem',
          'Informe o personagem, herói ou Miraculous!\n› Exemplos: *!escolhermiraculous cobra*, *!escolhermiraculous joaninha*, *!escolherpersonagem luka*\n› Ver lista completa: *!listapersonagens*'
        )
      }, { quoted: msg });
      return true;
    }
    const reg = salvarIdentidade(sender, pushName, pers, null, from);
    const kw = KWAMI_BY_ID.get(reg.kwamiId);
    const card = await gerarCardKwami(kw, { personagem: reg.personagem, energia: 100, vinculo: 60, fome: 90, transformado: false });
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(
        'Miraculous Vinculado!',
        `✦ *${pushName}* agora interpreta *${reg.personagem}* (*${reg.heroi}*)!\n` +
        `◈ *Miraculous:* ${reg.miraculous}\n` +
        `◈ *Seu Kwami:* ${kw.nome} (${kw.conceito})\n` +
        `◈ *Frase de Transformação:* "${kw.frase}"\n\n` +
        `› Agora você só precisa falar *"kwami"* ou *"${kw.nome}"* no chat para conversar direto, ou dizer *"${kw.frase}"* em qualquer mensagem para se transformar!`
      ), card);
    return true;
  }

  if (cmd === 'registrarmiraculous') {
    const ehAdmin = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdmin) {
      await sock.sendMessage(from, { text: decorarNatal('Acesso Restrito · ADMs', '◈ Apenas administradores podem registrar o Miraculous de outros membros!') }, { quoted: msg });
      return true;
    }
    const alvoJid = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant;
    const termoLimpo = textoArg.replace(/@\d+/g, '').trim();
    const pers = encontrarMiraculousOuPersonagem(termoLimpo);

    if (!alvoJid || !pers) {
      await sock.sendMessage(from, {
        text: decorarNatal('Registrar Miraculous (ADM)', 'Marque ou responda a pessoa e informe o Miraculous!\n› Exemplo: *!registrarmiraculous @amigo gato negro*')
      }, { quoted: msg });
      return true;
    }
    const alvoTag = '@' + alvoJid.split('@')[0];
    const reg = salvarIdentidade(alvoJid, alvoTag, pers, pushName, from);
    const kw = KWAMI_BY_ID.get(reg.kwamiId);
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Miraculous Registrado!',
        `✦ ${alvoTag} foi registrado(a) por *${pushName}* como *${reg.personagem}* (*${reg.heroi}*)!\n◈ *Miraculous:* ${reg.miraculous} · *Kwami:* ${kw.nome}\n› Agora ${alvoTag} pode falar *"kwami"* ou *"${kw.nome}"* direto no chat!`
      ),
      mentions: [alvoJid]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'removermiraculous') {
    const ehAdmin = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdmin) {
      await sock.sendMessage(from, { text: decorarNatal('Acesso Restrito · ADMs', '◈ Apenas administradores podem remover registros!') }, { quoted: msg });
      return true;
    }
    const alvoJid = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!alvoJid) {
      await sock.sendMessage(from, { text: decorarNatal('Remover Miraculous', 'Marque a pessoa: *!removermiraculous @pessoa*') }, { quoted: msg });
      return true;
    }
    const dbAll = loadDB('identidades_por_grupo', {});
    if (dbAll[from]) delete dbAll[from][alvoJid];
    saveDB('identidades_por_grupo', dbAll);
    await sock.sendMessage(from, {
      text: decorarNatal('Registro Removido', `◈ O Miraculous de @${alvoJid.split('@')[0]} foi devolvido à Caixa!`),
      mentions: [alvoJid]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'meumiraculous' || cmd === 'meupersonagem') {
    const reg = getIdentidade(sender, pushName, from);
    if (!reg) {
      await sock.sendMessage(from, {
        text: decorarNatal('Sem Miraculous Ainda', 'Você ainda não escolheu seu Miraculous!\n› Use *!listapersonagens* e escolha com *!escolhermiraculous cobra*!')
      }, { quoted: msg });
      return true;
    }
    const kw = KWAMI_BY_ID.get(reg.kwamiId) || kwData.kwamis[0];
    const kdb = loadDB('kwamis_users', {});
    const kst = kdb[sender] || { energia: 100, vinculo: 60, fome: 90, transformado: false };
    const card = await gerarCardKwami(kw, { ...kst, personagem: reg.personagem });
    const captionMira = decorarNatal(
      `Portador · ${reg.heroi}`,
      `✦ *Personagem Oficial:* ${reg.personagem} (*${reg.heroi}*)\n◈ *Miraculous:* ${reg.miraculous}\n◈ *Kwami:* ${kw.nome} (${kw.conceito})\n⚡ *Poder:* ${kw.poder}\n✦ *Transformar:* "${kw.frase}"\n◈ *Destransformar:* "${kw.fraseDes || `${kw.nome}, desligar!`}"`
    );
    await enviarComMidiaKwami(sock, from, msg, kw.id, captionMira, card);
    return true;
  }

  if (cmd === 'portadores') {
    const lista = getTodosPortadoresGrupo(from);
    if (!lista.length) {
      await sock.sendMessage(from, { text: decorarNatal('Portadores de Paris', 'Nenhum portador registrado ainda! Use *!escolhermiraculous <nome>*!') }, { quoted: msg });
      return true;
    }
    const mentions = lista.map(x => x.id).filter(Boolean);
    const txt = lista.map((p, i) => {
      const kw = KWAMI_BY_ID.get(p.kwamiId);
      const tag = p.id ? `@${p.id.split('@')[0]}` : p.usuarioNome;
      return `${i + 1}. ✦ ${tag} — *${p.personagem}* (*${p.heroi}*) · ${p.miraculous} _(${kw?.nome || p.kwamiId})_`;
    }).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Portadores Registrados', txt), mentions }, { quoted: msg });
    return true;
  }

  // CONVERSAR COM SEU KWAMI (IA REAL + PERSONALIDADE + GIF/FOTO DO KWAMI!)
  if (cmd === 'conversarkwami' || cmd === 'falarkwami' || cmd === 'kwamidialogo') {
    const minhaIdent = getIdentidade(sender, pushName, from);
    if (!minhaIdent) {
      await sock.sendMessage(from, { text: decorarNatal('Sem Kwami Vinculado', '◈ Você ainda não é portador(a) de um Miraculous!\n› Escolha o seu com *!escolhermiraculous cobra* (ou peça a um ADM: *!registrarmiraculous @você <miraculous>*) para desbloquear seu Kwami!') }, { quoted: msg });
      return true;
    }
    const { placa, kw } = await montarFalaKwamiComIA(sender, pushName, textoArg || `Oi ${minhaIdent.kwamiNome || 'kwami'}!`, null, from);
    const sent = await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    if (sent?.key?.id) {
      msgIdParaKwami.set(sent.key.id, { kwamiId: kw.id, sender });
      if (msgIdParaKwami.size > 300) msgIdParaKwami.delete(msgIdParaKwami.keys().next().value);
    }
    return true;
  }

  // INTERPRETAR COM PLACA SIMIH SUPER ENFEITADA DO SEU PERSONAGEM!
  if (cmd === 'interpretar' || cmd === 'minhaplaca') {
    const reg = getIdentidade(sender, pushName, from) || PERSONAGENS_MIRA[0];
    const partes = textoArg.split('|').map(x => x.trim());
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Interpretar com Placa Simih',
          `Separe por \`|\`:\n*!interpretar Ação | Fala | Ação Pós-Fala | Pensamento*\n\n› *Exemplo:*\n*!interpretar Olha os telhados nevados | Vamos proteger Paris! | Segura sua arma firme | Ninguém vai se machucar hoje*`
        )
      }, { quoted: msg });
      return true;
    }
    const placa = montarPlacaSimih({
      cabecalho: `${reg.icone || '✦'} ${aplicarFonte(reg.personagem || reg.nome, 'boldScript')} · ${estilizarBoldItalic(reg.heroi)}`,
      subtitulo: `Miraculous de ${reg.miraculous}`,
      citacao: reg.citacao,
      simbolosLinha: reg.simbolos || '✦ ◈ ∞ ✧',
      ornamento: '୨ৎ',
      iconeAcao: reg.icone || '✦',
      iconeFala: '💬',
      iconePos: '✧',
      iconePens: '💭',
      acao: partes[0] || `${reg.personagem || pushName} observa calmamente o ambiente`,
      fala: partes[1] || 'Estou pronto para a próxima cena.',
      posFala: partes[2] || 'Sorri confiante antes de seguir adiante',
      pensamento: partes[3] || 'Cada escolha muda o rumo da história',
      rodape: `${reg.heroi} · Paris`
    });
    await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleIdentidade,
  detectarGatilhoKwamiOuTransformacao,
  enviarFalaKwamiAuto,
  montarFalaKwamiDoUsuario,
  montarFalaKwamiComIA,
  getIdentidade,
  getTodosPortadoresGrupo,
  ALL_IDENTIDADE_COMMANDS
};
