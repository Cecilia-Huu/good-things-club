const staticText = {
  'page-title': ['扭出你的2027 · GOOD THINGS CLUB.', 'GOOD THINGS CLUB. · 2027'],
  'brand-subtitle': ['扭出你的2027', 'A little luck for 2027.'],
  'portrait-toggle': ['竖屏录制', 'Portrait Mode'],
  'portrait-exit': ['退出竖屏', 'Exit Portrait'],
  'preview-prompt': ['点「开启手势」显示摄像头', 'Turn on gestures to show your camera.'],
  'airpods-help-link': ['采集助手与连接说明', 'AirPods setup guide'],
  'pairing-label': ['连接码', 'Pairing code'],
  'airpods-calibrate': ['校准旋转轴', 'Calibrate rotation'],
  'airpods-zero': ['设为零位', 'Set starting position'],
  'hand-overlay-toggle': ['骨骼线', 'Hand tracking'],
  'recalibrate-hand': ['重校右手', 'Recalibrate right hand'],
  reset: ['复位视角', 'Reset view'],
  back: ['返回扭蛋机', 'Back to machine'],
  'save-card': ['保存祝福卡', 'Save fortune card'],
  'save-hint': ['长按图片保存，或点下方下载。', 'Touch and hold to save, or download below.'],
  'download-png': ['下载 PNG', 'Download PNG'],
  'close-png': ['关闭', 'Close'],
  'open-last': ['点击开蛋', 'Open capsule'],
  'put-aside': ['稍后开', 'Open later'],
  refill: ['补充扭蛋', 'Refill capsules'],
};

const aria = {
  language: ['切换为英文', 'Switch to Chinese'],
  product: ['GOOD THINGS CLUB 扭蛋机三维模型', 'GOOD THINGS CLUB 3D capsule machine'],
  knob: ['扭蛋机旋钮', 'Capsule machine knob'],
  'airpods-summary': ['AirPods 本地控制', 'AirPods controls'],
  'hand-video': ['本机摄像头全画幅预览', 'Full camera preview'],
  reset: ['回到初始视角', 'Reset camera view'],
  'png-preview': ['保存好运卡', 'Save fortune card'],
  'opening-actions': ['打开扭蛋', 'Open capsule'],
  'waiting-capsules': ['桌面待开扭蛋', 'Unopened capsules'],
  palettes: ['选择人生主题', 'Choose a theme'],
};

const text = {
  loading: ['正在加载 3D 模型…', 'Loading the 3D machine…'],
  loadError: ['3D 模型加载失败。请在支持 WebGL 2 的浏览器中重新打开。', 'The 3D machine could not load. Try a browser with WebGL 2 support.'],
  cameraOn: ['开启手势', 'Enable gestures'],
  cameraOff: ['关闭手势', 'Disable gestures'],
  'camera.loading': ['正在准备本机摄像头和手势识别…', 'Getting the camera and hand tracking ready…'],
  'camera.calibrating': ['请只把右手张开展示给镜头，左手移出画面。', 'Hold your right hand open. Keep your left hand out of frame.'],
  'camera.ready': ['右手已校准 · 画面仅在本机处理', 'Right hand calibrated. Camera stays on your device.'],
  'camera.denied': ['摄像头权限未开启，可点击开蛋。', 'Camera access was denied. You can still tap to open.'],
  'camera.ended': ['摄像头连接已结束，可点击开蛋。', 'The camera disconnected. You can still tap to open.'],
  'camera.error': ['摄像头暂不可用，可点击开蛋。', 'Camera unavailable. You can still tap to open.'],
  held: ['捏住了。慢慢张开拇指和食指。', 'Got it. Slowly spread your thumb and index finger.'],
  armed: ['用右手拇指和食指捏住扭蛋。', 'Pinch with your right thumb and index finger.'],
  showHand: ['先把张开的右手伸进画面。', 'Show your open right hand.'],
  calibrateFirst: ['先校准右手，或直接点击开蛋。', 'Calibrate your right hand, or tap to open.'],
  gestureTip: ['开启手势后，用右手捏合再张开。也可直接点击。', 'Enable gestures, then pinch and spread with your right hand. You can also tap to open.'],
  falling: ['扭蛋正在滚落', 'A capsule is on its way'],
  emptyWaiting: ['球舱已空 · 先打开桌上的扭蛋', 'Machine empty. Open a capsule from the tray.'],
  empty: ['球舱已空', 'The machine is empty'],
  waiting: ['可开桌上的扭蛋，也可继续向右拧', 'Open a capsule or turn again'],
  turn: ['按住旋钮向右拖动', 'Drag the knob to the right'],
  soundOn: ['开启 ASMR', 'Enable ASMR'],
  soundOff: ['关闭 ASMR', 'Disable ASMR'],
  cleanOn: ['隐藏操作控件', 'Hide controls'],
  cleanOff: ['显示操作控件', 'Show controls'],
  'air.off': ['先连接本机，再在助手点「开始」。', 'Connect, then click Start in the AirPods helper.'],
  'air.connecting': ['正在连接本机助手…', 'Connecting to the AirPods helper…'],
  'air.waiting': ['已连接网页。在本机助手点「开始」，等待左耳数据。', 'Connected. Click Start in the helper to pick up your left AirPod.'],
  'air.wrong-ear': ['未收到已验证的左耳数据。请戴上左耳再试。', 'No signal from the left AirPod. Put it on and try again.'],
  'air.connected': ['左耳已就绪。点「校准旋转轴」，3 秒内慢转约 45°并保持。', 'Left AirPod ready. Click Calibrate rotation, then slowly turn about 45° within 3 seconds and hold.'],
  'air.calibrating': ['正在校准旋转轴…', 'Calibrating rotation…'],
  'air.calibration-failed': ['校准未完成，请保持起始姿势再试一次。', 'Calibration did not finish. Return to your starting position and try again.'],
  'air.zero': ['回到起始姿势后点「设为零位」。', 'Return to your starting position, then click Set starting position.'],
  'air.armed': ['AirPods 已就绪。正向转动后回零即可再次出货。', 'AirPods ready. Turn, then return to the starting position to turn again.'],
  'air.returning': ['请将左耳回到起始姿势。', 'Return the left AirPod to its starting position.'],
  'air.stale': ['运动数据已暂停。恢复后回到起始姿势，再设为零位。', 'Motion paused. When it resumes, return to the starting position and set it again.'],
  'air.jump': ['姿态发生跳变，请重新设零。', 'Position changed suddenly. Set your starting position again.'],
  'air.unavailable': ['本机连接已断开。可以继续拖动，或重新连接 AirPods。', 'AirPods disconnected. Keep playing by dragging, or reconnect.'],
  'air.need-code': ['请启动采集助手，并粘贴终端显示的连接码。', 'Start the helper and paste the pairing code shown in Terminal.'],
  'air.connect': ['连接 AirPods', 'Connect AirPods'],
  'air.disconnect': ['断开 AirPods', 'Disconnect AirPods'],
};

let language = 'zh';
try { if (localStorage.getItem('gtc-language') === 'en') language = 'en'; } catch {}

export const isEnglish = () => language === 'en';
export const t = key => text[key]?.[Number(isEnglish())] ?? '';
export const themeQuestion = (key, theme) => isEnglish() ? ({
  C1: 'Who do I want to become?',
  C2: 'Who do I want by my side?',
  C3: 'How do I want to live?',
})[key] : theme.question;
export const capsuleLabel = (theme, number) => isEnglish() ?
  `${theme.en} · No. ${number}` : `${theme.zh} · 第 ${number} 颗`;

export function applyLanguage() {
  document.documentElement.lang = isEnglish() ? 'en' : 'zh-CN';
  for (const [id, values] of Object.entries(staticText)) {
    document.querySelector('#' + id).textContent = values[Number(isEnglish())];
  }
  for (const [id, values] of Object.entries(aria)) {
    document.querySelector('#' + id).setAttribute('aria-label', values[Number(isEnglish())]);
  }
  document.querySelector('#preview-image').alt = isEnglish() ? 'Generated fortune card' : '生成的好运卡';
}

export function toggleLanguage() {
  language = isEnglish() ? 'zh' : 'en';
  try { localStorage.setItem('gtc-language', language); } catch {}
}
