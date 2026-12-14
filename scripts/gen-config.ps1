# Tạo js/config.js từ file .env để chạy app trên máy.
# Cách dùng (từ thư mục gốc dự án):  powershell -ExecutionPolicy Bypass -File scripts\gen-config.ps1

$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env'
$out = Join-Path $root 'js\config.js'

if (-not (Test-Path $envFile)) {
  Write-Host "Chưa có file .env. Sao chép .env.example thành .env rồi điền giá trị." -ForegroundColor Yellow
  exit 1
}

$vars = @{}
foreach ($line in Get-Content -Encoding UTF8 $envFile) {
  if ($line -match '^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$') { $vars[$Matches[1]] = $Matches[2].Trim('"', "'") }
}

foreach ($k in 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY') {
  if (-not $vars[$k]) { Write-Host "Thiếu $k trong .env" -ForegroundColor Red; exit 1 }
}
if ($vars['SUPABASE_PUBLISHABLE_KEY'] -match '^sb_secret_|service_role') {
  Write-Host "Đây là secret key. Chỉ được dùng publishable key (sb_publishable_...)." -ForegroundColor Red
  exit 1
}

$js = @"
// Tự sinh từ .env bởi scripts/gen-config.ps1. Không sửa tay, không commit.
export const SUPABASE_URL = '$($vars['SUPABASE_URL'])';
export const SUPABASE_PUBLISHABLE_KEY = '$($vars['SUPABASE_PUBLISHABLE_KEY'])';
"@
[IO.File]::WriteAllText($out, $js + "`n", (New-Object Text.UTF8Encoding $false))
Write-Host "Đã tạo js/config.js" -ForegroundColor Green
