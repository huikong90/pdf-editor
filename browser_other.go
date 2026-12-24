//go:build !windows

package main

// Only used to test the program on Linux.
var extraFlags = []string{"--headless=new", "--no-sandbox", "--remote-debugging-port=9333"}

func browsers() []string { return []string{"/opt/pw-browsers/chromium", "/usr/bin/google-chrome"} }
