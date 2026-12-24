// PDF 编辑器 / PDF editor for Windows.
// Copyright (C) 2026 the contributors. Licensed under the GNU AGPL v3 or later; see LICENSE.
//
// This file is the whole Windows program around the editor. It does four things only:
//  1. serves the files in web/ (built into the exe) to this computer, on 127.0.0.1;
//  2. opens a Microsoft Edge (or Chrome) window on that address, with every other address switched off;
//  3. if it was started with a PDF ("Open with"), hands over that one file;
//  4. quits a few seconds after the last window closes.
//
// It never connects to another computer, never writes to the registry and never starts with Windows.
package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync/atomic"
	"time"
)

//go:embed web
var content embed.FS

// Same port every time, so the browser finds its settings again. The others are for a second window.
const firstPort, ports = 47613, 8

// The page may load from this program and nowhere else.
const policy = "default-src 'none'; script-src 'self' blob: 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob: data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

func main() {
	listener, err := listen()
	if err != nil {
		os.Exit(1)
	}
	address := listener.Addr().String()

	var windows, seen atomic.Int64 // open windows; whether one was ever open
	mux := http.NewServeMux()
	files, err := fs.Sub(content, "web")
	if err != nil {
		os.Exit(1)
	}
	mux.Handle("GET /", http.FileServerFS(files))
	mux.HandleFunc("GET /alive", func(w http.ResponseWriter, r *http.Request) {
		windows.Add(1)
		seen.Store(1)
		defer windows.Add(-1)
		w.Header().Set("Content-Type", "text/event-stream")
		fmt.Fprint(w, ": open\n\n")
		if f, ok := w.(http.Flusher); ok {
			f.Flush()
		}
		<-r.Context().Done()
	})

	target := "http://" + address + "/?app=1"
	if path := startFile(os.Args); path != "" {
		key := randomKey()
		target += "&open=" + key
		mux.HandleFunc("GET /open/"+key, func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("X-Name", url.PathEscape(filepath.Base(path)))
			w.Header().Set("Content-Type", "application/octet-stream")
			http.ServeFile(w, r, path)
		})
	}

	server := &http.Server{Handler: guard(address, mux), ReadHeaderTimeout: 10 * time.Second}
	go server.Serve(listener)

	if err := openWindow(target, address); err != nil {
		os.Exit(1)
	}
	// Wait up to a minute for the window, then stay for as long as one is open.
	for started := time.Now(); ; time.Sleep(time.Second) {
		if windows.Load() > 0 {
			continue
		}
		if seen.Load() == 0 {
			if time.Since(started) > time.Minute {
				return
			}
			continue
		}
		time.Sleep(4 * time.Second) // a reload closes and opens again
		if windows.Load() == 0 {
			return
		}
	}
}

func listen() (net.Listener, error) {
	var err error
	for i := 0; i < ports; i++ {
		var l net.Listener
		if l, err = net.Listen("tcp4", fmt.Sprintf("127.0.0.1:%d", firstPort+i)); err == nil {
			return l, nil
		}
	}
	return nil, err
}

// guard answers only this program's own page: other websites, and names pointed at 127.0.0.1, are refused.
func guard(address string, next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		site := r.Header.Get("Sec-Fetch-Site")
		if r.Host != address || (site != "" && site != "same-origin" && site != "none") {
			http.Error(w, "forbidden", http.StatusForbidden)
			return
		}
		h := w.Header()
		h.Set("Content-Security-Policy", policy)
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cache-Control", "no-cache")
		next.ServeHTTP(w, r)
	})
}

// startFile is the PDF this program was started with, if any.
func startFile(args []string) string {
	if len(args) != 2 || !strings.EqualFold(filepath.Ext(args[1]), ".pdf") {
		return ""
	}
	path, err := filepath.Abs(args[1])
	if err != nil {
		return ""
	}
	if info, err := os.Stat(path); err != nil || !info.Mode().IsRegular() {
		return ""
	}
	return path
}

func randomKey() string {
	b := make([]byte, 16)
	rand.Read(b)
	return hex.EncodeToString(b)
}

// openWindow starts the browser as a plain window with its own empty profile, so it shares nothing with
// normal browsing. host-resolver-rules makes every address except this program impossible to reach.
func openWindow(target, address string) error {
	base, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	profile := filepath.Join(base, "PDF-Editor", "window")
	if err := os.MkdirAll(profile, 0o700); err != nil {
		return err
	}
	for _, browser := range browsers() {
		if _, err := os.Stat(browser); err != nil {
			continue
		}
		return exec.Command(browser, append(extraFlags,
			"--app="+target,
			"--user-data-dir="+profile,
			"--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",
			"--no-proxy-server", // a proxy would look addresses up itself and get around the rule above
			"--window-size=1360,900",
			"--no-first-run", "--no-default-browser-check", "--no-pings",
			"--disable-background-networking", "--disable-background-mode", "--disable-component-update",
			"--disable-domain-reliability", "--disable-sync", "--disable-extensions",
		)...).Start()
	}
	return fmt.Errorf("Microsoft Edge was not found")
}
