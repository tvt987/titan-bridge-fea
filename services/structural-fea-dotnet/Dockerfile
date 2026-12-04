FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY TitanBridge.sln ./
COPY TitanBridge.Core/TitanBridge.Core.csproj TitanBridge.Core/
COPY TitanBridge.Api/TitanBridge.Api.csproj TitanBridge.Api/
RUN dotnet restore TitanBridge.Api/TitanBridge.Api.csproj

COPY TitanBridge.Core/ TitanBridge.Core/
COPY TitanBridge.Api/ TitanBridge.Api/
RUN dotnet publish TitanBridge.Api/TitanBridge.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_URLS=http://+:8080
ENV DOTNET_EnableDiagnostics=0

COPY --from=build /app/publish ./
USER app
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -fsS http://localhost:8080/api/v1/health || exit 1

ENTRYPOINT ["dotnet", "TitanBridge.Api.dll"]
