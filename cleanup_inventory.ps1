Add-Type -AssemblyName System.IO.Compression.FileSystem
$roots = @('C:\Users\seanb\Edudecks Archive', 'C:\Users\seanb\edu-dashboard_cleanup_quarantine')
$writer = [System.IO.StreamWriter]::new('C:\Users\seanb\edu-dashboard\cleanup_zip_inventory.jsonl', $false, [System.Text.Encoding]::UTF8)
try {
  foreach ($root in $roots) {
    foreach ($file in Get-ChildItem -LiteralPath $root -Filter '*.zip' -File) {
      Write-Output "Scanning $($file.FullName)"
      $zip = [System.IO.Compression.ZipFile]::OpenRead($file.FullName)
      try {
        $entries = @($zip.Entries | Where-Object { $_.Name -ne '' })
        $tops = @($entries | ForEach-Object { ($_.FullName -replace '\\','/').Split('/')[0] } | Sort-Object -Unique)
        $strip = $tops.Count -eq 1 -and @($entries | Where-Object { ($_.FullName -replace '\\','/') -notmatch '/' }).Count -eq 0
        foreach ($entry in $entries) {
          $path = $entry.FullName -replace '\\','/'
          if ($strip) { $path = $path.Substring($path.IndexOf('/') + 1) }
          $stream = $entry.Open(); $sha = [System.Security.Cryptography.SHA256]::Create()
          try { $hash = ([BitConverter]::ToString($sha.ComputeHash($stream))).Replace('-', '').ToLowerInvariant() } finally { $stream.Dispose(); $sha.Dispose() }
          $record = @{archive=$file.FullName;path=$path;size=$entry.Length;sha256=$hash} | ConvertTo-Json -Compress
          $writer.WriteLine($record)
        }
      } finally { $zip.Dispose(); $writer.Flush() }
    }
  }
} finally { $writer.Dispose() }
