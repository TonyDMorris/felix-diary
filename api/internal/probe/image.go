package probe

import (
	"image"

	_ "image/gif"
	_ "image/jpeg"
	_ "image/png"
	"io"
)

type ImageInfo struct {
	Width  int
	Height int
}

func Image(r io.Reader) (*ImageInfo, error) {
	cfg, _, err := image.DecodeConfig(r)
	if err != nil {
		return nil, err
	}
	return &ImageInfo{Width: cfg.Width, Height: cfg.Height}, nil
}
