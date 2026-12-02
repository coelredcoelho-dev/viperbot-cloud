const botState = {
  status: 'iniciando',          // 'iniciando' | 'aguardando_numero' | 'pareando' | 'conectado' | 'reconectando' | 'resetando'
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
  solicitarPareamentoFn: null,
  resetarSessaoFn: null,
  limparBadMacFn: null
};

module.exports = { botState };
