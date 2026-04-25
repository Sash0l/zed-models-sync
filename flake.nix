{
  description = "zed-models-sync - sync OpenAI-compatible /v1/models into Zed settings.json";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, nixpkgs, flake-utils }:
    flake-utils.lib.eachSystem [
      "x86_64-linux"
      "x86_64-darwin"
      "aarch64-darwin"
    ] (system:
      let
        pkgs = nixpkgs.legacyPackages.${system};
        version = "0.0.1";

        targetFor = {
          "x86_64-linux"   = "linux-x64-musl";
          "x86_64-darwin"  = "darwin-x64";
          "aarch64-darwin" = "darwin-arm64";
        };

        target = targetFor.${system};

        # NOTE: bump `version` and replace each sha256 below after each tagged release.
        # To get a fresh hash without manually computing it, set sha256 = pkgs.lib.fakeSha256;
        # build once, copy the "got:" hash from the error message back here.
        sha256For = {
          "x86_64-linux"   = pkgs.lib.fakeSha256;
          "x86_64-darwin"  = pkgs.lib.fakeSha256;
          "aarch64-darwin" = pkgs.lib.fakeSha256;
        };

        zed-models-sync = pkgs.stdenv.mkDerivation {
          pname = "zed-models-sync";
          inherit version;

          src = pkgs.fetchurl {
            url = "https://github.com/sash0l/zed-models-sync/releases/download/v${version}/zed-models-sync-${target}";
            sha256 = sha256For.${system};
          };

          dontUnpack = true;

          installPhase = ''
            install -Dm755 $src $out/bin/zed-models-sync
          '';

          meta = with pkgs.lib; {
            description = "Sync OpenAI-compatible /v1/models into Zed settings.json";
            homepage = "https://github.com/sash0l/zed-models-sync";
            platforms = [ "x86_64-linux" "x86_64-darwin" "aarch64-darwin" ];
            mainProgram = "zed-models-sync";
          };
        };
      in {
        packages.default = zed-models-sync;
        packages.zed-models-sync = zed-models-sync;
        apps.default = {
          type = "app";
          program = "${zed-models-sync}/bin/zed-models-sync";
        };
      });
}
