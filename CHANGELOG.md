# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).



## [0.7.5](https://github.com/rokucommunity/promises/compare/0.7.4...v0.7.5) - 2026-12-11
### Added
 - Adds Types to BrsDoc comments on public functions ([#39](https://github.com/rokucommunity/promises/pull/39))
### Changed
 - Security enhancements ([#89](https://github.com/rokucommunity/promises/pull/89), [#91](https://github.com/rokucommunity/promises/pull/91), [#94](https://github.com/rokucommunity/promises/pull/94), [#95](https://github.com/rokucommunity/promises/pull/95), [#98](https://github.com/rokucommunity/promises/pull/98))
 - upgrade to [@rokucommunity/bslint@0.8.49](https://github.com/rokucommunity/bslint/blob/v0.8.49/CHANGELOG.md#0849---2026-12-11). Notable changes since 0.8.46:
     - Security enhancements ([#206](https://github.com/rokucommunity/bslint/pull/206), [#218](https://github.com/rokucommunity/bslint/pull/218), [#221](https://github.com/rokucommunity/bslint/pull/221), [#223](https://github.com/rokucommunity/bslint/pull/223), [#234](https://github.com/rokucommunity/bslint/pull/234), [#242](https://github.com/rokucommunity/bslint/pull/242), [#247](https://github.com/rokucommunity/bslint/pull/247), [#255](https://github.com/rokucommunity/bslint/pull/255))
     - docs: fix typos in README ([#251](https://github.com/rokucommunity/bslint/pull/251))
     - Fix uninitialised var false positive for shorthand calls in nested namespaces ([#245](https://github.com/rokucommunity/bslint/pull/245))
     - Fix unused-variable false positive for loop-carried reads in nested loops ([#225](https://github.com/rokucommunity/bslint/pull/225))
 - upgrade to [brighterscript@0.73.9](https://github.com/rokucommunity/brighterscript/blob/v0.73.9/CHANGELOG.md#0739---2026-12-11). Notable changes since 0.73.3:
     - Security enhancements ([#1804](https://github.com/rokucommunity/brighterscript/pull/1804), [#1805](https://github.com/rokucommunity/brighterscript/pull/1805), [#1854](https://github.com/rokucommunity/brighterscript/pull/1854), [#1873](https://github.com/rokucommunity/brighterscript/pull/1873), [#1875](https://github.com/rokucommunity/brighterscript/pull/1875), [#1882](https://github.com/rokucommunity/brighterscript/pull/1882), [#1951](https://github.com/rokucommunity/brighterscript/pull/1951), [#1955](https://github.com/rokucommunity/brighterscript/pull/1955), [#1974](https://github.com/rokucommunity/brighterscript/pull/1974), [#2014](https://github.com/rokucommunity/brighterscript/pull/2014))
     - Give `AND` higher precedence than OR in the parser ([#1999](https://github.com/rokucommunity/brighterscript/pull/1999))
     - docs: Added a docs website ([#1991](https://github.com/rokucommunity/brighterscript/pull/1991), [#2001](https://github.com/rokucommunity/brighterscript/pull/2001))
     - Short-circuit indexed and xml attribute gets in `??` and ternary ([#1984](https://github.com/rokucommunity/brighterscript/pull/1984))
     - Scrape roku docs from the dev-doc gitlab repo ([#1981](https://github.com/rokucommunity/brighterscript/pull/1981))
     - Respect `--project` path when running `bsc --init` (#1941) ([#1957](https://github.com/rokucommunity/brighterscript/pull/1957))
     - Prevent self-named namespaced const from resolving to itself in hover and definition (#1940) ([#1949](https://github.com/rokucommunity/brighterscript/pull/1949))
     - Honor `.git/info/exclude` when filtering LSP paths ([#1943](https://github.com/rokucommunity/brighterscript/pull/1943))
     - Fix "Maximum call stack size exceeded" when transpiling very large classes and blocks ([#1937](https://github.com/rokucommunity/brighterscript/pull/1937))
     - Add component-scope coverage for recursive const resolution ([#1904](https://github.com/rokucommunity/brighterscript/pull/1904))
     - Add `bsc --init` to create a new bsconfig.json ([#1892](https://github.com/rokucommunity/brighterscript/pull/1892))
     - Allow a namespaced const to reference an outer symbol with the same name ([#1905](https://github.com/rokucommunity/brighterscript/pull/1905))
     - Add `...` (DotDotDot) token to the lexer ([#1896](https://github.com/rokucommunity/brighterscript/pull/1896))
     - Fix crash stripping sourceMappingURL comment from non-transpiled files ([#1821](https://github.com/rokucommunity/brighterscript/pull/1821))
     - Tolerate older BrsTranspileState in continue back-transpile ([#1812](https://github.com/rokucommunity/brighterscript/pull/1812))
     - Locate the super() call when injecting field initializers ([#1803](https://github.com/rokucommunity/brighterscript/pull/1803))
 - upgrade to [roku-deploy@3.18.5](https://github.com/rokucommunity/roku-deploy/blob/v3.18.5/CHANGELOG.md#3185---2026-12-11). Notable changes since 3.18.4:
     - Security enhancements ([#399](https://github.com/rokucommunity/roku-deploy/pull/399), [#401](https://github.com/rokucommunity/roku-deploy/pull/401), [#430](https://github.com/rokucommunity/roku-deploy/pull/430), [#439](https://github.com/rokucommunity/roku-deploy/pull/439), [#444](https://github.com/rokucommunity/roku-deploy/pull/444), [#460](https://github.com/rokucommunity/roku-deploy/pull/460), [#474](https://github.com/rokucommunity/roku-deploy/pull/474), [#480](https://github.com/rokucommunity/roku-deploy/pull/480))
     - fix: ignore commented manifest lines and preserve them when rewriting ([#477](https://github.com/rokucommunity/roku-deploy/pull/477))
 - upgrade to [rooibos-roku@5.17.0](https://github.com/rokucommunity/rooibos/blob/v5.17.0/CHANGELOG.md#5170---2026-10-06). Notable changes since 5.16.5:
     - Add Roku Cloud Emulator (RCE) support via CLI ([#447](https://github.com/rokucommunity/rooibos/pull/447))
     - Istanbul HTML code coverage reports and improved coverage accuracy ([#275](https://github.com/rokucommunity/rooibos/pull/275))
     - Security enhancements ([#426](https://github.com/rokucommunity/rooibos/pull/426), [#429](https://github.com/rokucommunity/rooibos/pull/429), [#439](https://github.com/rokucommunity/rooibos/pull/439), [#444](https://github.com/rokucommunity/rooibos/pull/444), [#446](https://github.com/rokucommunity/rooibos/pull/446))
     - Process every test suite in a file, not just the first ([#441](https://github.com/rokucommunity/rooibos/pull/441))
     - Support enums and constants in @params annotations ([#438](https://github.com/rokucommunity/rooibos/pull/438))
     - upgrade to [roku-debug@0.24.6](https://github.com/rokucommunity/roku-debug/blob/v0.24.6/CHANGELOG.md#0246---2026-10-01). Notable changes since 0.24.3:
         - Security enhancements ([#419](https://github.com/rokucommunity/roku-debug/pull/419), [#427](https://github.com/rokucommunity/roku-debug/pull/427))
     - Fixed ignored tests count reporting in the summary output ([#435](https://github.com/rokucommunity/rooibos/pull/435))
 - upgrade to [ropm@0.11.12](https://github.com/rokucommunity/ropm/blob/v0.11.12/CHANGELOG.md#01112---2026-12-11). Notable changes since 0.11.11:
     - Security enhancements ([#161](https://github.com/rokucommunity/ropm/pull/161), [#164](https://github.com/rokucommunity/ropm/pull/164), [#166](https://github.com/rokucommunity/ropm/pull/166), [#167](https://github.com/rokucommunity/ropm/pull/167), [#168](https://github.com/rokucommunity/ropm/pull/168), [#171](https://github.com/rokucommunity/ropm/pull/171))
     - Fix brsdoc type prefixing for indented comments, array types, and interface methods ([#169](https://github.com/rokucommunity/ropm/pull/169))



## [0.7.4](https://github.com/rokucommunity/promises/compare/0.7.3...v0.7.4) - 2026-09-09
### Changed
 - upgrade to [@rokucommunity/bslint@0.8.46](https://github.com/rokucommunity/bslint/blob/master/CHANGELOG.md#0846---2026-09-09). Notable changes since 0.8.45:
 - upgrade to [rooibos-roku@5.16.5](https://github.com/rokucommunity/rooibos/blob/master/CHANGELOG.md#5165---2026-09-09). Notable changes since 5.16.4:
     - Security enhancements ([#405](https://github.com/rokucommunity/rooibos/pull/405), [#406](https://github.com/rokucommunity/rooibos/pull/406), [#407](https://github.com/rokucommunity/rooibos/pull/407), [#409](https://github.com/rokucommunity/rooibos/pull/409), [#410](https://github.com/rokucommunity/rooibos/pull/410), [#411](https://github.com/rokucommunity/rooibos/pull/411), [#412](https://github.com/rokucommunity/rooibos/pull/412), [#414](https://github.com/rokucommunity/rooibos/pull/414), [#421](https://github.com/rokucommunity/rooibos/pull/421))
 - upgrade to [ropm@0.11.11](https://github.com/rokucommunity/ropm/blob/master/CHANGELOG.md#01111---2026-09-09). Notable changes since 0.11.10:
     - Security enhancements ([#159](https://github.com/rokucommunity/ropm/pull/159))



## [0.7.3](https://github.com/rokucommunity/promises/compare/0.7.2...v0.7.3) - 2026-09-09
### Changed
 - upgrade to [@rokucommunity/bslint@0.8.45](https://github.com/rokucommunity/bslint/blob/master/CHANGELOG.md#0845---2026-09-02). Notable changes since 0.8.44:
     - Security enhancements ([#196](https://github.com/rokucommunity/bslint/pull/196), [#198](https://github.com/rokucommunity/bslint/pull/198))
 - upgrade to [brighterscript@0.73.3](https://github.com/rokucommunity/brighterscript/blob/master/CHANGELOG.md#0733---2026-09-09). Notable changes since 0.73.1:
     - Security enhancements ([#1796](https://github.com/rokucommunity/brighterscript/pull/1796))
 - upgrade to [ropm@0.11.10](https://github.com/rokucommunity/ropm/blob/master/CHANGELOG.md#01110---2026-09-02). Notable changes since 0.11.9:
     - Security enhancements ([#147](https://github.com/rokucommunity/ropm/pull/147), [#152](https://github.com/rokucommunity/ropm/pull/152), [#154](https://github.com/rokucommunity/ropm/pull/154), [#156](https://github.com/rokucommunity/ropm/pull/156))



## [0.7.2](https://github.com/rokucommunity/promises/compare/0.7.1...v0.7.2) - 2026-09-02
### Changed
 - Security enhancements ([#82](https://github.com/rokucommunity/promises/pull/82), [#84](https://github.com/rokucommunity/promises/pull/84), [#83](https://github.com/rokucommunity/promises/pull/83))
 - upgrade to [@rokucommunity/bslint@0.8.44](https://github.com/rokucommunity/bslint/blob/master/CHANGELOG.md#0844---2026-06-10). Notable changes since 0.8.43:
 - upgrade to [brighterscript@0.73.1](https://github.com/rokucommunity/brighterscript/blob/master/CHANGELOG.md#0731---2026-09-02). Notable changes since 0.72.5:
 - upgrade to [roku-deploy@3.18.4](https://github.com/rokucommunity/roku-deploy/blob/master/CHANGELOG.md#3184---2026-09-02). Notable changes since 3.17.6:
 - upgrade to [rooibos-roku@5.16.4](https://github.com/rokucommunity/rooibos/blob/master/CHANGELOG.md#5164---2026-06-10). Notable changes since 5.16.3:
 - upgrade to [ropm@0.11.9](https://github.com/rokucommunity/ropm/blob/master/CHANGELOG.md#0119---2026-06-10). Notable changes since 0.11.8:



## [0.7.1](https://github.com/rokucommunity/promises/compare/0.7.0...v0.7.1) - 2026-06-10
### Changed
 - Security enhancements ([#76](https://github.com/rokucommunity/promises/pull/76)) ([#77](https://github.com/rokucommunity/promises/pull/77)) ([#78](https://github.com/rokucommunity/promises/pull/78)) ([#79](https://github.com/rokucommunity/promises/pull/79)) ([#80](https://github.com/rokucommunity/promises/pull/80))
 - upgrade to [@rokucommunity/bslint@0.8.43](https://github.com/rokucommunity/bslint/blob/master/CHANGELOG.md#0843---2026-05-12).
   - Security enhancements
 - upgrade to [brighterscript@0.72.5](https://github.com/rokucommunity/brighterscript/blob/master/CHANGELOG.md#0725---2026-06-10).
   - Security enhancements
 - upgrade to [roku-deploy@3.17.6](https://github.com/rokucommunity/roku-deploy/blob/master/CHANGELOG.md#3176---2026-06-04).
   - Security enhancements
 - upgrade to [rooibos-roku@5.16.3](https://github.com/rokucommunity/rooibos/blob/master/CHANGELOG.md#5163---2026-05-20).
   - Security enhancements
 - upgrade to [ropm@0.11.8](https://github.com/rokucommunity/ropm/blob/master/CHANGELOG.md#0118---2026-05-30).
   - Security enhancements



## [0.7.0](https://github.com/rokucommunity/promises/compare/0.6.7...v0.7.0) - 2026-04-21
### Added
 - Full promise support in Task threads ([#67](https://github.com/rokucommunity/promises/pull/67))
### Changed
 - Better context param mismatch handling ([#69](https://github.com/rokucommunity/promises/pull/69))
 - Reduce data cloning ([#68](https://github.com/rokucommunity/promises/pull/68))
 - upgrade to [roku-deploy@3.16.5](https://github.com/rokucommunity/roku-deploy/blob/master/CHANGELOG.md#3165---2026-04-13). Notable changes since 3.14.4:



## [0.6.7](https://github.com/rokucommunity/promises/compare/0.6.6...v0.6.7) - 2025-10-31
### Fixed
 - Fix `repositoryUrl` ([529b745](https://github.com/rokucommunity/promises/commit/529b745))
 - Fix issue with default function callbacks being incorrectly prefixed ([#58](https://github.com/rokucommunity/promises/pull/58))
 - chore: fix link to roku-promise in README.md ([#56](https://github.com/rokucommunity/promises/pull/56))



## [0.6.6](https://github.com/rokucommunity/promises/compare/0.6.5...v0.6.6) - 2025-06-14
### Fixed
 - bug in publishing flow that wasn't properly preparing the package for npm publishing ([#](https://github.com/rokucommunity/promises/pull/52))



## [0.6.5](https://github.com/rokucommunity/promises/compare/0.6.4...v0.6.5) - 2025-06-10
### Changed
 - Change bslint to a devDependency ([#50](https://github.com/rokucommunity/promises/pull/50))



## [0.6.4](https://github.com/rokucommunity/promises/compare/0.6.3...v0.6.4) - 2025-06-10
### Changed
 - upgrade to [brighterscript@0.69.10](https://github.com/rokucommunity/brighterscript/blob/master/CHANGELOG.md#06910---2025-06-03). Notable changes since 0.65.5:
 - upgrade to [roku-deploy@3.12.6](https://github.com/rokucommunity/roku-deploy/blob/master/CHANGELOG.md#3126---2025-06-03). Notable changes since 3.10.3:
 - upgrade to [rooibos-roku@5.15.7](https://github.com/rokucommunity/rooibos/blob/master/CHANGELOG.md#5157---2025-04-16). Notable changes since 5.15.6:
 - chore: linting ([#42](https://github.com/rokucommunity/promises/pull/42))
 - chore: update the demo with the latest code ([#37](https://github.com/rokucommunity/promises/pull/37))
 - chore: an issue where the LSP was not detecting the demo folder as a project ([#38](https://github.com/rokucommunity/promises/pull/38))
### Fixed
 - bug in preprocessing script that missed some default arg prefixing ([#47](https://github.com/rokucommunity/promises/pull/47))
 - wrong error message when missing context and add listener location debugging ([#40](https://github.com/rokucommunity/promises/pull/40))



## [0.6.3](https://github.com/rokucommunity/promises/compare/v0.6.2...0.6.3) - 2025-03-26
### Fixed
 - Issue that resulted in needing bslib as a dependancy ([#36](https://github.com/rokucommunity/promises/pull/36))



## [0.6.2](https://github.com/rokucommunity/promises/compare/v0.6.1...0.6.2) - 2025-03-25
### Fixed
 - Issue where user defined errors would also be logged ([#35](https://github.com/rokucommunity/promises/pull/35))



## [0.6.1](https://github.com/rokucommunity/promises/compare/v0.6.0...0.6.1) - 2025-03-25
### Fixed
 - Issue where type definitions where malformed ([#34](https://github.com/rokucommunity/promises/pull/34))



## [0.6.0](https://github.com/rokucommunity/promises/compare/v0.5.0...v0.6.0) - 2025-03-25
### Added
 - Add `Promises.try()` function ([#33](https://github.com/rokucommunity/promises/pull/33))
 - Support logging when crashes are detected in callback functions ([#32](https://github.com/rokucommunity/promises/pull/32))
 - Support default callback handlers ([#30](https://github.com/rokucommunity/promises/pull/30))
### Fixed
 - better callback param missmatch handling ([#31](https://github.com/rokucommunity/promises/pull/31))
 - (breaking change) `.finally()` not correctly respecting rejections ([#29](https://github.com/rokucommunity/promises/pull/29))



## [0.5.0](https://github.com/rokucommunity/promises/compare/v0.4.0...v0.5.0) - 2024-11-18
### Added
 - Feature/allSettled(), any(), race(). ([#25](https://github.com/rokucommunity/promises/pull/25))
### Changed
 - all internal promise rejections now reject with an exception object instead of a string ([#25](https://github.com/rokucommunity/promises/pull/25))



## [0.4.0](https://github.com/rokucommunity/promises/compare/v0.3.0...v0.4.0) - 2024-10-18
### Fixed
 - Prevent stackoverflow ([#23](https://github.com/rokucommunity/promises/pull/23))



## [0.3.0](https://github.com/rokucommunity/promises/compare/v0.2.0...v0.3.0) - 2024-08-23
### Fixed
 - fix bug where `resolve` and `reject` could unintentionally cause node creation ([#21](https://github.com/rokucommunity/promises/pull/21))



## [0.2.0](https://github.com/rokucommunity/promises/compare/v0.1.0...v0.2.0) - 2023-12-14
### Fixed
 - issue with recursive promise callbacks not calling the inner-registered callbacks ([#13](https://github.com/rokucommunity/promises/pull/13))



## [0.1.0](https://github.com/rokucommunity/promises/compare/v0.0.1...v0.1.0) - 2023-09-12
### Changed
 - use GitHub Actions to publish releases



## [0.0.1](https://github.com/rokucommunity/promises/compare/ead925eabcb57c80bb27968a96c71494c78b3fdf...97d15723c631b36d15b92d283822b9cd042ac81b) - 2023-09-12
### Added
 - initial release
