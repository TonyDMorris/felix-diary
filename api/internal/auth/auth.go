package auth

import (
	"crypto/subtle"
)

type Authenticator struct {
	username string
	hash     *passwordHash
}

func New(username, password string) (*Authenticator, error) {
	h, err := hashPassword(password)
	if err != nil {
		return nil, err
	}
	return &Authenticator{username: username, hash: h}, nil
}

func (a *Authenticator) Verify(username, password string) bool {
	userOK := subtle.ConstantTimeCompare([]byte(username), []byte(a.username)) == 1
	passOK := a.hash.verify(password)
	return userOK && passOK
}
