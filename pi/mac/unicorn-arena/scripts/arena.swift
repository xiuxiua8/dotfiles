import Cocoa
import ApplicationServices
import Darwin

let args = Array(CommandLine.arguments.dropFirst())
if args.contains("--help") || args.isEmpty {
    print("usage: arena --dry-run | --run [--refresh]\ninterval: 5 seconds\nstop: Escape or switch away from game\nstart: unwon free-battle opponent highlighted\nlimit: one battle per invocation, supervisor verifies balance")
    exit(0)
}
let allowed: Set<String> = ["--run", "--dry-run", "--refresh", "--refresh-only"]
guard args.allSatisfy({ allowed.contains($0) }), Set(args).count == args.count,
      args.contains("--run") != args.contains("--dry-run") else {
    print("error: use --run or --dry-run, optionally --refresh"); exit(2)
}
let refresh = args.contains("--refresh")
// Delay belongs to the state reached AFTER the key, not before it.
let steps: [(String, CGKeyCode, Double)] = args.contains("--refresh-only") ? [("G",5,2)] : [("J",38,1),("J",38,3),("J",38,10),("Return",36,1),("Left",123,1),("J",38,8),("J",38,5)] + (refresh ? [("G",5,2)] : [])
if args.contains("--dry-run") {
    for (name,_,delay) in steps { print("step: \(name), wait_seconds: \(delay)") }
    print("prepare_seconds: 5\nverified_reward: false")
    exit(0)
}
guard AXIsProcessTrusted() else {
    print("error: Accessibility permission required for the launching terminal"); exit(1)
}
let target = "org.nxnative.010054b01ad92000"
var held: CGKeyCode?
func release() {
    if let key = held {
        CGEvent(keyboardEventSource: nil,virtualKey: key,keyDown: false)?.post(tap: .cghidEventTap)
        held = nil
    }
}
func abort(_ reason: String) -> Never {
    release(); print("stopped: \(reason)\nverified_reward: false"); exit(1)
}
signal(SIGINT, SIG_IGN); signal(SIGTERM, SIG_IGN)
let interrupt = DispatchSource.makeSignalSource(signal: SIGINT, queue: .global())
interrupt.setEventHandler { abort("SIGINT") }; interrupt.resume()
let terminate = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .global())
terminate.setEventHandler { abort("SIGTERM") }; terminate.resume()
func check() {
    guard NSWorkspace.shared.frontmostApplication?.bundleIdentifier == target else { abort("game lost focus") }
    if CGEventSource.keyState(.combinedSessionState,key: 53) { abort("Escape") }
}
func wait(_ seconds: Double, guarded: Bool = true) {
    let deadline = ProcessInfo.processInfo.systemUptime + seconds
    while ProcessInfo.processInfo.systemUptime < deadline {
        if guarded { check() }
        Thread.sleep(forTimeInterval: 0.025)
    }
}
guard let game = NSRunningApplication.runningApplications(withBundleIdentifier: target).first else { abort("game is not running") }
game.activate(options: [.activateAllWindows])
fputs("Preparing game for 5 seconds. Escape or focus loss stops playback.\n",stderr)
wait(5,guarded:false)
for (name,key,delay) in steps {
    check()
    guard let down = CGEvent(keyboardEventSource:nil,virtualKey:key,keyDown:true) else { abort("cannot create event") }
    held = key; down.post(tap:.cghidEventTap)
    wait(0.18); release()
    fputs("sent: \(name)\n",stderr)
    wait(delay)
}
print("status: sequence_completed\nverified_reward: false\nnext: inspect screenshot and actual coin balance before another battle")
