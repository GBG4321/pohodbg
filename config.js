// Настройки на сайта — един файл за публичната карта и за админ панела.
// Тези ключове са публични по замисъл (стоят в браузъра). Тук НИКОГА не слагай service_role / sb_secret ключ.
window.EKO_CONFIG = {
  SUPABASE_URL: 'https://lnavbcmjksyudwgqlzkf.supabase.co',
  SUPABASE_KEY: 'sb_publishable_NdSkTBZK16RVpysPyqHssw__mPLVfHc',

  // Ключ от openrouteservice.org (за "Следвай пътеките" в редактора). Постави го между кавичките:
  ORS_KEY: 'eyJvcmciOiI1YjNjZTM1OTc4NTExMTAwMDFjZjYyNDgiLCJpZCI6IjVjMDcxMzQ1MDQ0OTQxNjVhZmE2ODlmNjI4MzMxYzc0IiwiaCI6Im11cm11cjY0In0=',

  MAP_STYLE: 'https://tiles.openfreemap.org/styles/liberty',
  START_CENTER: [26.005, 43.642],
  START_ZOOM: 12.4
};
