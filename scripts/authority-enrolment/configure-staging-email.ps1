# Run interactively as the Windows user who will retain the encrypted backup.
# This helper never accepts a project reference or writes a token to disk.
$ErrorActionPreference = 'Stop'
$previousToken = $env:SUPABASE_ACCESS_TOKEN
$secureToken = $null
$tokenPointer = [IntPtr]::Zero
$config = $null
$serialized = $null
$headers = $null
try {
    $secureToken = Read-Host 'Supabase personal access token (input is hidden)' -AsSecureString
    $tokenPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureToken)
    $env:SUPABASE_ACCESS_TOKEN = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($tokenPointer)
    if ([string]::IsNullOrWhiteSpace($env:SUPABASE_ACCESS_TOKEN)) { throw 'Empty token' }

    $headers = @{ Authorization = 'Bearer ' + $env:SUPABASE_ACCESS_TOKEN }
    $config = Invoke-RestMethod -Method Get -Uri 'https://api.supabase.com/v1/projects/owvxggviughmpursepof/config/auth' -Headers $headers -MaximumRedirection 0
    $siteOrigin = try { ([Uri]$config.site_url).GetLeftPart([UriPartial]::Authority) } catch { 'unavailable' }
    Write-Host "Staging redirect site origin: $siteOrigin"
    Write-Host "Email OTP length: $($config.mailer_otp_length); email send interval (seconds): $($config.smtp_max_frequency); TOTP enrolment enabled: $($config.mfa_totp_enroll_enabled); TOTP verification enabled: $($config.mfa_totp_verify_enabled)"
    $serialized = $config | ConvertTo-Json -Depth 100 -Compress
    $backupDir = Join-Path $env:LOCALAPPDATA 'MyLearna\GovernanceAuth'
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    $backupPath = Join-Path $backupDir ('staging-auth-' + [DateTime]::UtcNow.ToString('yyyyMMddTHHmmssfffffffZ') + '.dpapi')
    $serialized | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $backupPath -Encoding ASCII
    Write-Host "Encrypted staging configuration backup saved to $backupPath"

    & node (Join-Path $PSScriptRoot 'auth-email-config.mjs') apply
    if ($LASTEXITCODE -ne 0) { throw 'Apply or readback failed' }
    & node (Join-Path $PSScriptRoot 'auth-email-config.mjs') verify
    if ($LASTEXITCODE -ne 0) { throw 'Fresh verification failed' }
    Write-Host 'Staging templates applied and independently verified.'
} catch {
    Write-Error 'Staging configuration was not verified. Check staging token permissions and script output; do not share the token.' -ErrorAction Continue
    exit 1
} finally {
    $env:SUPABASE_ACCESS_TOKEN = $previousToken
    if ($tokenPointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($tokenPointer) }
    if ($secureToken) { $secureToken.Dispose() }
    $headers = $null; $config = $null; $serialized = $null
}
