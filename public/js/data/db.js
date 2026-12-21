const DB = {
    _cache: null,
    _clearCache() { this._cache = null; },
    _n(v) { return Number(v) || 0; }
};
