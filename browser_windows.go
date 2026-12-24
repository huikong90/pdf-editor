package main

import (
	"os"
	"path/filepath"
)

var extraFlags []string

// browsers lists where Microsoft Edge, then Chrome, is normally installed.
func browsers() []string {
	var out []string
	for _, app := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
		for _, root := range []string{"ProgramFiles(x86)", "ProgramFiles", "LocalAppData"} {
			if dir := os.Getenv(root); dir != "" {
				out = append(out, filepath.Join(dir, app))
			}
		}
	}
	return out
}
