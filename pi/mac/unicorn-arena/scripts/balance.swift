import Cocoa
import Vision
let target = "org.nxnative.010054b01ad92000"
guard let app = NSRunningApplication.runningApplications(withBundleIdentifier:target).first,
 let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [[String:Any]],
 let window = windows.first(where: { ($0[kCGWindowOwnerPID as String] as? Int32) == app.processIdentifier && ($0[kCGWindowLayer as String] as? Int) == 0 }),
 let id = window[kCGWindowNumber as String] as? Int else { print("error: game window unavailable"); exit(1) }
let path = NSTemporaryDirectory()+"arena-balance.png"
let capture = Process(); capture.executableURL = URL(fileURLWithPath:"/usr/sbin/screencapture"); capture.arguments = ["-x","-l",String(id),path]
try capture.run(); capture.waitUntilExit()
guard capture.terminationStatus == 0 else { exit(1) }
let request = VNRecognizeTextRequest(); request.recognitionLevel = .accurate; request.recognitionLanguages = ["zh-Hans","en-US"]; request.usesLanguageCorrection = false
request.regionOfInterest = CGRect(x:0.76,y:0,width:0.24,height:0.15)
try VNImageRequestHandler(url:URL(fileURLWithPath:path)).perform([request])
let rows = (request.results ?? []).compactMap { o -> (Double,String)? in
 guard let t=o.topCandidates(1).first else { return nil }; return (o.boundingBox.midY,t.string)
}.sorted { $0.0 < $1.0 }
// Coin balance is the lowest numeric text at the lower right. Money G is above it.
for (_,text) in rows {
 if text.contains("G") { continue }
 let digits = text.filter { $0.isASCII && $0.isNumber }
 if let n=Int(digits), n >= 0, n < 1000000 { print(n); exit(0) }
}
fputs("balance unreadable; stop rather than guessing\n",stderr); exit(1)
