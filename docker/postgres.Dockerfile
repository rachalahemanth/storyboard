# Custom PostgreSQL with pgvector and pgmq
FROM pgvector/pgvector:pg16

# Install dependencies for building PGMQ
RUN apt-get update && apt-get install -y \
    build-essential \
    postgresql-server-dev-16 \
    git \
    make \
    && rm -rf /var/lib/apt/lists/*

# Clone and install PGMQ (latest version for create_if_not_exists support)
RUN cd /tmp && \
    git clone --branch v1.8.1 https://github.com/tembo-io/pgmq.git && \
    cd pgmq/pgmq-extension && \
    make && \
    make install && \
    cd / && \
    rm -rf /tmp/pgmq

# Clean up build dependencies
RUN apt-get purge -y git && apt-get autoremove -y

EXPOSE 5432
