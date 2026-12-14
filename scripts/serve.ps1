# Chạy app trên máy tại http://localhost:5500 (cần thiết vì app dùng ES modules,
# trình duyệt không cho chạy module khi mở file trực tiếp).
# Cách dùng:  powershell -ExecutionPolicy Bypass -File scripts\serve.ps1  [-Port 5500]

param([int]$Port = 5500, [switch]$NoBrowser)

$root = (Resolve-Path (Split-Path -Parent $PSScriptRoot)).Path
$types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json'; '.svg' = 'image/svg+xml'
  '.png' = 'image/png'; '.ico' = 'image/x-icon'; '.webmanifest' = 'application/manifest+json'
}
# Chỉ phục vụ những gì cũng được đưa lên web
$allowed = @('index.html', 'css', 'js')

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "DailyBasic đang chạy: http://localhost:$Port/  (Ctrl+C để dừng)" -ForegroundColor Green
if (-not $NoBrowser) { Start-Process "http://localhost:$Port/" }

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ($rel -eq '') { $rel = 'index.html' }
    $path = [IO.Path]::GetFullPath((Join-Path $root $rel))
    $top = $rel.Split('/')[0]
    $res = $ctx.Response
    if ($path.StartsWith($root) -and ($allowed -contains $top) -and (Test-Path $path -PathType Leaf)) {
      $bytes = [IO.File]::ReadAllBytes($path)
      $ext = [IO.Path]::GetExtension($path).ToLower()
      $res.ContentType = if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' }
      $res.Headers.Add('Cache-Control', 'no-store')
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
      $res.StatusCode = 404
    }
    $res.Close()
  }
} finally {
  $listener.Stop()
}
