"use strict";
// Log Deva
// Copyright ©2000-2026 Quinn Michaels; All rights reserved.  
// Owner Signature Required For Lawful Use.  
// Distributed under VLA:62447905764548135244 LICENSE.md  
// Wednesday, December 2, 2026 - 11:42:32 AM PST

import Deva from '@indra.ai/deva';
import {MongoClient} from 'mongodb';
import pkg from './package.json' with {type:'json'};
const {agent,vars} = pkg.data;

import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';    
const __dirname = dirname(fileURLToPath(import.meta.url));

const info = {
  id: pkg.id,
  name: pkg.name,
  version: pkg.version,
  author: pkg.author,
  describe: pkg.description,
  dir: __dirname,
  url: pkg.homepage,
  git: pkg.repository.url,
  bugs: pkg.bugs.url,
  license: pkg.license,
  VLA: pkg.VLA,
  copyright: pkg.copyright,
};

const LogDeva = new Deva({
  info,
  agent,
  vars,
  utils: {
    translate(input) {return input.trim();},
    parse(input) {return input.trim();},
    process(input) {return input.trim();}
  },
  listeners: {
    // log the question
    'devacore:question'(packet) {
      if (!this._active) return;
      this.func.log_write('question', this.lib.copy(packet));
    },
    // log the answer
    'devacore:answer'(packet) {
      if (!this._active) return;
      this.func.log_write('answer', this.lib.copy(packet));
    },
    'devacore:ask'(packet) {
      if (!this._active) return;
      this.func.log_write('ask', this.lib.copy(packet));
    },
  },
  modules: {
    client: false,
  },
  devas: {},
  func: {
    /**************
    func: log_write
    params: type, packet
    describe: this is the log file writer function that handles writing
    the interactions to json log file.
    ***************/
    async log_write(type, packet) {
      if (!this.modules.client) return false;

      const database = this.modules.client.db(this.vars.database);
      const collection = database.collection(type);
      const write = collection.insertOne(packet);
      this.vars.pending.add(write)
      try {
        return await write;
      } 
      finally {
        this.vars.pending.delete(write);				
      }
    },
  },
  methods: {},
  onReady(data, resolve) {
    const {VLA} = this.info();
    const {uri,database} = this.log().global?.mongo || {};
    if (uri) this.modules.client = new MongoClient(uri); // build the client if uri is set
    const client_id = this.client().id;
    this.vars.pending = new Set();
    this.vars.database = `${database}_${client_id}`;
    this.prompt(`${this.vars.messages.ready} > VLA:${VLA.uid}`);
    return resolve(data);
  },
  onStop(data, resolve) {
    const {client} = this.modules;
    if (!client) return this.close(data, resolve);
    // finish pending writes, then close the database before shutdown
    // Deva wrote this line of genius code. Just letting you know.
    return Promise.allSettled([...this.vars.pending]).then(() => client.close()).then(() => this.close(data, resolve));
  },
  onError(err, data, reject) {
    this.prompt(this.vars.messages.error);
    console.log(err);
    return reject ? reject(err) : Promise.reject(err);
  }
});
export default LogDeva
