REPO_ROOT := $(dir $(abspath $(lastword $(MAKEFILE_LIST))))
WHATSAPP_DEV := $(REPO_ROOT)platform/scripts/whatsapp-dev.mjs

.PHONY: help ngrok whatsapp-setup whatsapp whatsapp-check whatsapp-retry whatsapp-test

help:
	@echo "make ngrok          Start the inbound WhatsApp webhook and print its public callback URL"
	@echo "make whatsapp-setup Prepare .env.local and download ngrok locally"
	@echo "make whatsapp       Run the inbound webhook on localhost"
	@echo "make whatsapp-check Check configured fields without printing credentials"
	@echo "make whatsapp-retry Retry failed inbox jobs"
	@echo "make whatsapp-test  Run inbound WhatsApp tests with mocked services"

ngrok:
	@node "$(WHATSAPP_DEV)" ngrok

whatsapp-setup:
	@node "$(WHATSAPP_DEV)" setup

whatsapp:
	@node "$(WHATSAPP_DEV)" serve

whatsapp-check:
	@node "$(WHATSAPP_DEV)" check

whatsapp-retry:
	@node "$(WHATSAPP_DEV)" retry

whatsapp-test:
	@node --test "$(REPO_ROOT)platform/server/whatsapp/"*.test.ts "$(REPO_ROOT)platform/scripts/whatsapp-dev.test.mjs"
