import Cocoa
import CoreMotion
import Network

// Adapted from the project's AirPods-CHOP bridge. See licenses/AirPods-CHOP-MIT.txt.
private struct MotionFrame: Encodable {
    let token: String
    let source: Int
    let tick: Double
    let q: [Double]
}

final class App: NSObject, NSApplicationDelegate {
    private let motion = CMHeadphoneMotionManager()
    private let token: String
    private let connection: NWConnection
    private let label = NSTextField(wrappingLabelWithString:
        "请先连接 AirPods Pro 2（USB‑C），戴上左耳，再点开始。")
    private var window: NSWindow!
    private var lastUI = 0.0
    private var lastAck = 0.0
    private var leaseTimer: Timer?

    init(port: NWEndpoint.Port, token: String) {
        self.token = token
        self.connection = NWConnection(host: "127.0.0.1", port: port, using: .udp)
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        connection.start(queue: .main)
        receiveAck()
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 460, height: 162),
                          styleMask: [.titled, .closable, .miniaturizable], backing: .buffered, defer: false)
        window.title = "GOOD THINGS CLUB · AirPods 本地助手"
        label.frame = NSRect(x: 24, y: 67, width: 412, height: 60)
        window.contentView!.addSubview(label)
        let start = NSButton(title: "开始", target: self, action: #selector(startMotion))
        start.frame = NSRect(x: 24, y: 23, width: 110, height: 30)
        window.contentView!.addSubview(start)
        let stop = NSButton(title: "停止", target: self, action: #selector(stopMotion))
        stop.frame = NSRect(x: 144, y: 23, width: 110, height: 30)
        window.contentView!.addSubview(stop)
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    @objc private func startMotion() {
        motion.stopDeviceMotionUpdates()
        leaseTimer?.invalidate()
        lastUI = 0
        guard motion.isDeviceMotionAvailable else {
            label.stringValue = "暂无运动数据。请确认耳机已连到这台 Mac，戴上左耳后重试。"
            return
        }
        lastAck = ProcessInfo.processInfo.systemUptime
        leaseTimer = Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] _ in
            guard let self, ProcessInfo.processInfo.systemUptime - self.lastAck > 8 else { return }
            self.stopMotion()
            self.label.stringValue = "网页未保持连接。请先在网页连接 AirPods，再点开始。"
        }
        label.stringValue = "正在等待耳机运动数据…"
        motion.startDeviceMotionUpdates(to: .main) { [weak self] sample, error in
            guard let self else { return }
            if error != nil {
                self.label.stringValue = "运动数据不可用。请核对系统权限和耳机连接。"
                return
            }
            guard let sample else { return }
            let q = sample.attitude.quaternion
            let frame = MotionFrame(token: self.token, source: sample.sensorLocation.rawValue,
                tick: sample.timestamp.truncatingRemainder(dividingBy: 10000), q: [q.x, q.y, q.z, q.w])
            guard let bytes = try? JSONEncoder().encode(frame) else { return }
            self.connection.send(content: bytes, completion: .contentProcessed { _ in })
            if sample.timestamp - self.lastUI > 0.2 {
                self.lastUI = sample.timestamp
                self.label.stringValue = frame.source == 1
                    ? "已收到左耳数据。可以回到网页连接并校准。"
                    : "已收到运动数据。请切换到已验证的左耳配置。"
            }
        }
    }

    @objc private func stopMotion() {
        motion.stopDeviceMotionUpdates()
        leaseTimer?.invalidate()
        leaseTimer = nil
        label.stringValue = "采集已停止。"
    }

    private func receiveAck() {
        connection.receiveMessage { [weak self] data, _, _, error in
            guard let self, error == nil else { return }
            if data == Data(self.token.utf8) {
                self.lastAck = ProcessInfo.processInfo.systemUptime
            }
            self.receiveAck()
        }
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) {
        stopMotion()
        connection.cancel()
    }
}

let args = CommandLine.arguments
guard args.count == 3, let value = UInt16(args[1]), value > 0,
      let port = NWEndpoint.Port(rawValue: value),
      args[2].range(of: "^[a-f0-9]{64}$", options: .regularExpression) != nil else {
    exit(64)
}
let application = NSApplication.shared
let delegate = App(port: port, token: args[2])
application.delegate = delegate
application.setActivationPolicy(.regular)
application.run()
