const botState = {
  status: 'iniciando',          // 'iniciando' | 'aguardando_numero' | 'pareando' | 'conectado' | 'reconectando'
  conectado: false,
  numeroConectado: '',
  codigoPareamento: '',
  numeroPareamento: '',
  ultimaErroPareamento: '',
  iniciadoEm: Date.now(),
  ultimaConexaoEm: null,
  cloudAtiva: false,
  cloudStatus: 'Local (Termux / PC)',
  cloudUltimoBackup: null,
  cloudTotalRegistros: 0,
  solicitarPareamentoFn: null
};

module.exports = { botState };
