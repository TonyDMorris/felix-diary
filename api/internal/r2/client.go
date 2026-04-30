package r2

import (
	"context"
	"fmt"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	awscfg "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

type Client struct {
	internal *s3.Client
	presign  *s3.PresignClient
	bucket   string
}

type Settings struct {
	InternalEndpoint string
	PublicEndpoint   string
	Region           string
	Bucket           string
	AccessKey        string
	SecretKey        string
	UsePathStyle     bool
}

func New(ctx context.Context, s Settings) (*Client, error) {
	creds := credentials.NewStaticCredentialsProvider(s.AccessKey, s.SecretKey, "")
	base, err := awscfg.LoadDefaultConfig(ctx,
		awscfg.WithRegion(s.Region),
		awscfg.WithCredentialsProvider(creds),
	)
	if err != nil {
		return nil, fmt.Errorf("aws config: %w", err)
	}

	internalCfg := s3.NewFromConfig(base, func(o *s3.Options) {
		if s.InternalEndpoint != "" {
			o.BaseEndpoint = aws.String(s.InternalEndpoint)
		}
		o.UsePathStyle = s.UsePathStyle
	})

	publicCfg := internalCfg
	if s.PublicEndpoint != "" && s.PublicEndpoint != s.InternalEndpoint {
		publicCfg = s3.NewFromConfig(base, func(o *s3.Options) {
			o.BaseEndpoint = aws.String(s.PublicEndpoint)
			o.UsePathStyle = s.UsePathStyle
		})
	}

	return &Client{
		internal: internalCfg,
		presign:  s3.NewPresignClient(publicCfg),
		bucket:   s.Bucket,
	}, nil
}

func (c *Client) Bucket() string { return c.bucket }

func (c *Client) PresignPut(ctx context.Context, key, contentType string, ttl time.Duration) (string, error) {
	req, err := c.presign.PresignPutObject(ctx, &s3.PutObjectInput{
		Bucket:      aws.String(c.bucket),
		Key:         aws.String(key),
		ContentType: aws.String(contentType),
	}, s3.WithPresignExpires(ttl))
	if err != nil {
		return "", err
	}
	return req.URL, nil
}

func (c *Client) PresignGet(ctx context.Context, key string, ttl time.Duration) (string, error) {
	req, err := c.presign.PresignGetObject(ctx, &s3.GetObjectInput{
		Bucket: aws.String(c.bucket),
		Key:    aws.String(key),
	}, s3.WithPresignExpires(ttl))
	if err != nil {
		return "", err
	}
	return req.URL, nil
}

func (c *Client) Head(ctx context.Context, key string) (size int64, contentType string, err error) {
	out, err := c.internal.HeadObject(ctx, &s3.HeadObjectInput{
		Bucket: aws.String(c.bucket),
		Key:    aws.String(key),
	})
	if err != nil {
		return 0, "", err
	}
	if out.ContentLength != nil {
		size = *out.ContentLength
	}
	if out.ContentType != nil {
		contentType = *out.ContentType
	}
	return size, contentType, nil
}

func (c *Client) Get(ctx context.Context, key string) (*s3.GetObjectOutput, error) {
	return c.internal.GetObject(ctx, &s3.GetObjectInput{
		Bucket: aws.String(c.bucket),
		Key:    aws.String(key),
	})
}

func (c *Client) Delete(ctx context.Context, key string) error {
	_, err := c.internal.DeleteObject(ctx, &s3.DeleteObjectInput{
		Bucket: aws.String(c.bucket),
		Key:    aws.String(key),
	})
	return err
}
