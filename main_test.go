package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestGuardRefusesOtherSites(t *testing.T) {
	h := guard("127.0.0.1:47613", http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	for _, c := range []struct {
		host, site string
		want       int
	}{{"127.0.0.1:47613", "same-origin", 200}, {"127.0.0.1:47613", "none", 200}, {"evil.example:47613", "", 403}, {"127.0.0.1:47613", "cross-site", 403}, {"127.0.0.1:47613", "same-site", 403}} {
		r := httptest.NewRequest("GET", "/", nil)
		r.Host = c.host
		if c.site != "" {
			r.Header.Set("Sec-Fetch-Site", c.site)
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != c.want {
			t.Errorf("%s %s: got %d, want %d", c.host, c.site, w.Code, c.want)
		}
	}
}

func TestStartFileTakesOnlyOnePDF(t *testing.T) {
	dir := t.TempDir()
	pdf, txt := filepath.Join(dir, "a.PDF"), filepath.Join(dir, "a.txt")
	os.WriteFile(pdf, []byte("%PDF-"), 0o600)
	os.WriteFile(txt, []byte("x"), 0o600)
	if startFile([]string{"app", pdf}) != pdf {
		t.Error("PDF was not accepted")
	}
	for _, args := range [][]string{{"app"}, {"app", txt}, {"app", dir}, {"app", filepath.Join(dir, "none.pdf")}, {"app", pdf, pdf}} {
		if startFile(args) != "" {
			t.Errorf("%v was accepted", args)
		}
	}
}

func TestListensOnlyOnThisComputer(t *testing.T) {
	l, err := listen()
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	if host := l.Addr().String()[:10]; host != "127.0.0.1:" {
		t.Errorf("listening on %s", host)
	}
}
