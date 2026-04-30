package probe

import (
	"context"
	"encoding/json"
	"errors"
	"os/exec"
	"strconv"
)

type AVInfo struct {
	DurationMs int
	Width      int
	Height     int
}

type ffprobeOut struct {
	Streams []struct {
		CodecType string `json:"codec_type"`
		Width     int    `json:"width"`
		Height    int    `json:"height"`
	} `json:"streams"`
	Format struct {
		Duration string `json:"duration"`
	} `json:"format"`
}

func AV(ctx context.Context, path string) (*AVInfo, error) {
	cmd := exec.CommandContext(ctx,
		"ffprobe",
		"-v", "error",
		"-print_format", "json",
		"-show_streams",
		"-show_format",
		path,
	)
	out, err := cmd.Output()
	if err != nil {
		return nil, err
	}
	var probed ffprobeOut
	if err := json.Unmarshal(out, &probed); err != nil {
		return nil, err
	}
	if len(probed.Streams) == 0 {
		return nil, errors.New("no streams")
	}
	info := &AVInfo{}
	if probed.Format.Duration != "" {
		if d, err := strconv.ParseFloat(probed.Format.Duration, 64); err == nil {
			info.DurationMs = int(d * 1000)
		}
	}
	for _, s := range probed.Streams {
		if s.CodecType == "video" {
			info.Width = s.Width
			info.Height = s.Height
			break
		}
	}
	return info, nil
}
