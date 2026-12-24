# Keeps this PC free for games while tests run. Every script that starts a test browser does this first:
#   . "$root\dev\gentle.ps1"
#   Enter-Slot
# What this PowerShell starts afterwards runs only on the four efficiency cores (logical processors 12-15 of the
# i5-14400F), at idle priority. Enter-Slot waits until fewer than two scripts are using a test browser. The slot is
# free again after Exit-Slot or when the script ends.
$self = [Diagnostics.Process]::GetCurrentProcess()
if ([Environment]::ProcessorCount -ge 16) { $self.ProcessorAffinity = [IntPtr]0xF000 }
$self.PriorityClass = 'Idle'

function Enter-Slot {
  if ($script:slot) { return }
  while ($true) {
    foreach ($n in 1..2) {
      try {
        $script:slot = [IO.File]::Open("$env:TEMP\defense-test-$n.lock", 'OpenOrCreate', 'ReadWrite', 'None')
        return
      } catch [IO.IOException] { }
    }
    Start-Sleep -Milliseconds 300
  }
}

function Exit-Slot {
  if ($script:slot) { $script:slot.Dispose() }
  $script:slot = $null
}
